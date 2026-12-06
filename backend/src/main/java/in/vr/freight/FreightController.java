package in.vr.freight;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Duration;
import java.util.*;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/freight")
public class FreightController extends Records {
  private final JdbcTemplate jdbc;
  private final String password;

  private final BrokerTotp secondFactor;
  private final String sessionKey;

  public FreightController(JdbcTemplate jdbc, @Value("${BROKER_ADMIN_PASSWORD:}") String password,
      @Value("${BROKER_TOTP_SECRET:}") String secret) {
    this.jdbc = jdbc;
    this.password = password;
    this.secondFactor = new BrokerTotp(secret);
    this.sessionKey = digest("broker-mfa-v1:" + digest(password) + ":" + digest(secret));
  }

  private boolean configured() {
    return password.length() >= 12;
  }

  static String digest(String s) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
  }

  private void admin(HttpServletRequest req) {
    String token =
        Arrays.stream(Optional.ofNullable(req.getCookies()).orElse(new Cookie[0]))
            .filter(c -> c.getName().equals("broker_session"))
            .map(Cookie::getValue)
            .findFirst()
            .orElse("");
    boolean ok =
        configured() && secondFactor.configured() && !token.isBlank()
            && Boolean.TRUE.equals(
                jdbc.queryForObject(
                    "select exists(select 1 from broker_session where fingerprint=? and"
                        + " expires_at>now())",
                    Boolean.class,
                    digest(token + ":" + sessionKey)));
    check(ok, "Sign in to access brokerage records.", 401);
  }

  static void origin(HttpServletRequest req) {
    String value = req.getHeader("Origin");
    if (value == null) return;
    try {
      check(
          Objects.equals(URI.create(value).getAuthority(), req.getHeader("Host"))
              || value.equals(System.getenv("PUBLIC_ORIGIN")),
          "Cross-site requests are not accepted.",
          403);
    } catch (IllegalArgumentException e) {
      throw new Failure("Invalid origin.", 403);
    }
  }

  static ObjectNode body(HttpServletRequest req, int max) throws IOException {
    check(
        req.getContentType() != null
            && req.getContentType().toLowerCase(Locale.ROOT).startsWith("application/json"),
        "JSON content type required.",
        415);
    byte[] raw = req.getInputStream().readNBytes(max + 1);
    check(raw.length <= max, "Request too large.", 413);
    try {
      var b = JSON.readTree(raw);
      check(b != null && b.isObject(), "JSON object required.");
      return (ObjectNode) b;
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
      throw new Failure("Malformed JSON.", 400);
    }
  }

  private ObjectNode records(boolean lock) {
    String data =
        jdbc.queryForObject(
            "select records::text from broker_state where id=1" + (lock ? " for update" : ""),
            String.class);
    try {
      return (ObjectNode) JSON.readTree(data);
    } catch (IOException ex) {
      throw new IllegalStateException(ex);
    }
  }

  private ObjectNode change(Function<ObjectNode, ObjectNode> update) {
    ObjectNode db = records(true);
    ObjectNode result = update.apply(db);
    jdbc.update("update broker_state set records=cast(? as jsonb) where id=1", db.toString());
    return result;
  }

  static ResponseEntity.BodyBuilder result(int status) {
    return ResponseEntity.status(status)
        .cacheControl(CacheControl.noStore())
        .header("X-Content-Type-Options", "nosniff");
  }

  @ExceptionHandler(Failure.class)
  ResponseEntity<?> failure(Failure e) {
    return result(e.status).body(obj("error", e.getMessage()));
  }

  @GetMapping({"/health", "/config"})
  ResponseEntity<?> config(HttpServletRequest req) {
    return result(200)
        .body(
            req.getRequestURI().endsWith("health")
                ? obj("status", "ok", "configured", configured())
                : obj(
                    "app",
                    "Setu Supply Chain Solutions",
                    "version",
                    1,
                    "configured",
                    configured()));
  }

  private void ready() {
    check(configured(), "Configure BROKER_ADMIN_PASSWORD (at least 12 characters).", 503);
  }

  private ResponseCookie cookie(HttpServletRequest req, String token, long seconds) {
    return ResponseCookie.from("broker_session", token)
        .path("/api/freight/")
        .httpOnly(true)
        .sameSite("Strict")
        .secure(
            req.isSecure()
                || Optional.ofNullable(System.getenv("PUBLIC_ORIGIN"))
                    .orElse("")
                    .startsWith("https://"))
        .maxAge(Duration.ofSeconds(seconds))
        .build();
  }

  @Transactional
  @PostMapping("/admin/login")
  ResponseEntity<?> login(HttpServletRequest req) throws IOException {
    origin(req);
    ready();
    check(secondFactor.configured(), "Broker sign-in is unavailable.", 503);
    ObjectNode b = body(req, 16000);
    // Lock the account row so concurrent attempts on different servers share one limit.
    var guard = jdbc.queryForMap("""
        select last_totp_step, case when window_start > clock_timestamp() - interval '10 minutes'
                    then failures else 0 end as recent,
               greatest(0, ceil(extract(epoch from blocked_until - clock_timestamp())))::int as wait
        from broker_login_guard where id=1 for update
        """);
    int wait = ((Number) guard.get("wait")).intValue();
    if (wait > 0) return cooldown(wait);
    long acceptedStep = secondFactor.acceptedStep(s(b, "code"), java.time.Instant.now().getEpochSecond(),
        ((Number) guard.get("last_totp_step")).longValue());
    if (acceptedStep < 0 || !MessageDigest.isEqual(
        digest(password).getBytes(StandardCharsets.US_ASCII),
        digest(s(b, "password")).getBytes(StandardCharsets.US_ASCII))) {
      int failures = ((Number) guard.get("recent")).intValue() + 1;
      jdbc.update("""
          update broker_login_guard set failures=?,
            window_start=case when ?=1 then clock_timestamp() else window_start end,
            blocked_until=case when ?>=5 then clock_timestamp()+interval '10 minutes' end
          where id=1
          """, failures, failures, failures);
      // Return the rejection normally so the failed-attempt count is committed.
      if (failures >= 5) {
        org.slf4j.LoggerFactory.getLogger(FreightController.class).warn("Broker login cooldown started");
        return cooldown(600);
      }
      return result(401).body(obj("error", "Incorrect password or authenticator code."));
    }
    jdbc.update("update broker_login_guard set failures=0, blocked_until=null, last_totp_step=? where id=1", acceptedStep);
    String token = Trips.token();
    jdbc.update("delete from broker_session where expires_at<=now()");
    jdbc.update(
        "insert into broker_session values (?,now()+interval '8 hours')",
        digest(token + ":" + sessionKey));
    return result(200)
        .header("Set-Cookie", cookie(req, token, 28800).toString())
        .body(obj("authenticated", true));
  }

  private ResponseEntity<?> cooldown(int seconds) {
    return result(429).header(HttpHeaders.RETRY_AFTER, Integer.toString(seconds))
        .body(obj("error", "Too many login attempts. Try again in a few minutes."));
  }

  @PostMapping("/admin/logout")
  ResponseEntity<?> logout(HttpServletRequest req) {
    origin(req);
    for (Cookie c : Optional.ofNullable(req.getCookies()).orElse(new Cookie[0]))
      if (c.getName().equals("broker_session"))
        jdbc.update(
            "delete from broker_session where fingerprint=?",
            digest(c.getValue() + ":" + sessionKey));
    return result(200)
        .header("Set-Cookie", cookie(req, "", 0).toString())
        .body(obj("success", true));
  }

  @GetMapping("/public/board")
  ResponseEntity<?> board() {
    ready();
    return result(200).body(Market.board(records(false)));
  }

  @GetMapping("/public/trips/{token}")
  ResponseEntity<?> driverTrip(@PathVariable String token) {
    ready();
    ObjectNode db = records(false);
    return result(200).body(Trips.view(db, Trips.driver(db, token)));
  }

  @GetMapping("/admin/dashboard")
  ResponseEntity<?> dashboard(HttpServletRequest req) {
    ready();
    admin(req);
    return result(200).body(Market.dashboard(records(false)));
  }

  @GetMapping("/admin/export")
  ResponseEntity<?> exportRecords(HttpServletRequest req) {
    ready();
    admin(req);
    return result(200).body(records(false));
  }

  @GetMapping("/admin/matches/{id}")
  ResponseEntity<?> matches(@PathVariable String id, HttpServletRequest req) {
    ready();
    admin(req);
    return result(200).body(Market.matches(records(false), id));
  }

  @Transactional
  @PostMapping("/public/{table:loads|trucks|applications}")
  ResponseEntity<?> submit(@PathVariable String table, HttpServletRequest req) throws IOException {
    origin(req);
    ready();
    ObjectNode b = body(req, 16000), out = change(db -> Market.submit(db, table, b));
    return result(s(out, "reference").equals("RECEIVED") ? 202 : 201).body(out);
  }

  @Transactional
  @PostMapping({
    "/admin/quotes",
    "/admin/trips",
    "/admin/trips/{id}/payments",
    "/public/trips/{token}/requests"
  })
  ResponseEntity<?> create(
      HttpServletRequest req,
      @PathVariable(required = false) String id,
      @PathVariable(required = false) String token)
      throws IOException {
    origin(req);
    ready();
    if (token == null) admin(req);
    ObjectNode b = body(req, 16000);
    return result(id == null ? 201 : 200)
        .body(
            change(
                db ->
                    token != null
                        ? Trips.request(db, Trips.driver(db, token), b)
                        : id != null
                            ? Trips.pay(db, id, b)
                            : req.getRequestURI().endsWith("/quotes")
                                ? Market.quote(db, b)
                                : Trips.create(db, b)));
  }

  @Transactional
  @PatchMapping("/admin/{table:applications|trucks|loads|quotes|requests|trips}/{id}/status")
  ResponseEntity<?> update(
      @PathVariable String table, @PathVariable String id, HttpServletRequest req)
      throws IOException {
    origin(req);
    ready();
    admin(req);
    ObjectNode b = body(req, 16000);
    return result(200)
        .body(
            change(
                db ->
                    switch (table) {
                      case "requests" -> Trips.review(db, id, b);
                      case "trips" -> Trips.advance(db, id, b);
                      default -> Market.update(db, table, id, b);
                    }));
  }

  @Transactional
  @PostMapping({"/admin/documents", "/public/trips/{token}/documents"})
  ResponseEntity<?> upload(@PathVariable(required = false) String token, HttpServletRequest req)
      throws IOException {
    origin(req);
    ready();
    if (token == null) admin(req);
    ObjectNode b = body(req, 4300000);
    return result(201)
        .body(
            change(
                db -> {
                  ObjectNode t =
                      token != null
                          ? Trips.driver(db, token)
                          : s(b, "tripId").isEmpty() ? null : need(db, "trips", s(b, "tripId"));
                  String truck =
                      t == null ? s(need(db, "trucks", s(b, "truckId")), "id") : s(t, "truckId");
                  String mime = s(b, "mime"),
                      kind = s(b, "kind"),
                      name = field(b, "name", 120).replace('/', '_').replace('\\', '_');
                  check(
                      name.length() >= 3
                          && in(
                              kind, "pod", "loading", "unloading", "vehicle", "clearance", "other"),
                      "Invalid document details.");
                  byte[] bytes;
                  try {
                    bytes = Base64.getDecoder().decode(s(b, "base64"));
                  } catch (IllegalArgumentException e) {
                    throw new Failure("Invalid file encoding.", 400);
                  }
                  check(bytes.length <= 3 * 1024 * 1024, "Maximum file size is 3 MB.", 413);
                  String prefix = HexFormat.of().formatHex(bytes, 0, Math.min(12, bytes.length));
                  check(
                      switch (mime) {
                        case "application/pdf" -> prefix.startsWith("255044462d");
                        case "image/png" -> prefix.startsWith("89504e470d0a1a0a");
                        case "image/jpeg" -> bytes.length > 3 && prefix.startsWith("ffd8ff");
                        case "image/webp" ->
                            prefix.startsWith("52494646")
                                && prefix.endsWith("57454250")
                                && bytes.length >= 12;
                        default -> false;
                      },
                      "Invalid file content or unsupported file type.",
                      415);
                  check(db.withArray("documents").size() <= 20000, "Document limit reached.", 507);
                  String id = "DOC-" + UUID.randomUUID();
                  ObjectNode doc =
                      obj(
                          "id",
                          id,
                          "tripId",
                          t == null ? "" : s(t, "id"),
                          "truckId",
                          truck,
                          "kind",
                          kind,
                          "mime",
                          mime,
                          "name",
                          name,
                          "size",
                          bytes.length,
                          "submittedBy",
                          token == null ? "broker" : "trucker",
                          "createdAt",
                          now());
                  jdbc.update("insert into freight_attachment(id,content) values (?,?)", id, bytes);
                  db.withArray("documents").add(doc);
                  event(db, "document", id, "Evidence received for " + truck);
                  return obj("document", doc);
                }));
  }

  @GetMapping({"/admin/documents/{id}", "/public/trips/{token}/documents/{id}"})
  ResponseEntity<?> download(
      @PathVariable String id,
      @PathVariable(required = false) String token,
      HttpServletRequest req) {
    ready();
    if (token == null) admin(req);
    ObjectNode db = records(false), doc = need(db, "documents", id);
    if (token != null)
      check(s(Trips.driver(db, token), "id").equals(s(doc, "tripId")), "Document not found.", 404);
    var bytes =
        jdbc.queryForObject("select content from freight_attachment where id=?", byte[].class, id);
    return result(200)
        .contentType(MediaType.parseMediaType(s(doc, "mime")))
        .header(
            "Content-Disposition",
            ContentDisposition.attachment()
                .filename(s(doc, "name"), StandardCharsets.UTF_8)
                .build()
                .toString())
        .header("Content-Security-Policy", "default-src 'none'; sandbox")
        .body(bytes);
  }

  @GetMapping("/public/tracking/{token}")
  ResponseEntity<?> tracking(@PathVariable String token) {
    ready();
    ObjectNode db = records(false);
    ObjectNode trip = find(db, "trips", "trackingToken", token);
    check(trip != null && token.length() >= 25 && trackingActive(trip), "Tracking link not found.", 404);
    ObjectNode load = need(db, "loads", s(trip, "loadId"));
    ObjectNode out = pick(trip, "id status");
    out.setAll(pick(load, "origin destination loadingDate"));
    out.set(
        "milestones",
        JSON.valueToTree(rows(trip, "history").stream().map(h -> pick(h, "status at")).toList()));
    if (trip.has("checkIn")) out.set("checkIn", pick(trip.get("checkIn"), "location at"));
    return result(200).body(out);
  }

  @Transactional
  @PostMapping("/admin/trips/{id}/replace-driver-link")
  ResponseEntity<?> replaceDriverLink(@PathVariable String id, HttpServletRequest req)
      throws IOException {
    origin(req);
    ready();
    admin(req);
    String previous = s(body(req, 1000), "previousToken");
    return result(200).body(change(db -> {
      ObjectNode trip = need(db, "trips", id);
      check(!previous.isBlank() && previous.equals(s(trip, "token")),
          "The driver link has changed. Reopen the trip to see its current link.", 409);
      trip.put("token", Trips.token());
      event(db, "driver-access", id, "Broker replaced the private driver link");
      return obj("replaced", true);
    }));
  }

  private boolean trackingActive(ObjectNode trip) {
    return trip.path("trackingExpiresAt").asLong() > System.currentTimeMillis();
  }

  @Transactional
  @DeleteMapping("/admin/trips/{id}/tracking-link")
  ResponseEntity<?> revokeTracking(@PathVariable String id, HttpServletRequest req) {
    origin(req);
    ready();
    admin(req);
    return result(200).body(change(db -> {
      var trip = need(db, "trips", id);
      trip.remove(List.of("trackingToken", "trackingExpiresAt"));
      event(db, "tracking", id, "Customer tracking link revoked");
      return obj("revoked", true);
    }));
  }

  @Transactional
  @PostMapping("/admin/trips/{id}/tracking-link")
  ResponseEntity<?> trackingLink(@PathVariable String id, HttpServletRequest req) {
    origin(req);
    ready();
    admin(req);
    return result(200)
        .body(
            change(
                db -> {
                  ObjectNode trip = need(db, "trips", id);
                  if (s(trip, "trackingToken").isBlank() || !trackingActive(trip)) {
                    trip.put("trackingToken", Trips.token());
                    trip.put("trackingExpiresAt", System.currentTimeMillis() + Duration.ofDays(30).toMillis());
                  }
                  return pick(trip, "trackingToken");
                }));
  }

  @Transactional
  @PostMapping("/public/trips/{token}/check-in")
  ResponseEntity<?> checkIn(@PathVariable String token, HttpServletRequest req) throws IOException {
    origin(req);
    ready();
    ObjectNode b = body(req, 16000);
    String location = field(b, "location", 100);
    check(location.length() >= 2, "Enter a town or landmark.");
    return result(200)
        .body(
            change(
                db -> {
                  ObjectNode trip = Trips.driver(db, token);
                  check(
                      !in(
                          s(trip, "status"),
                          "closed",
                          "delivered",
                          "pod_submitted",
                          "pod_accepted"),
                      "Delivery already complete.",
                      409);
                  ObjectNode update = obj("location", location, "at", now());
                  trip.set("checkIn", update);
                  event(db, "trip", s(trip, "id"), "Driver reported location: " + location);
                  return update;
                }));
  }

  @Transactional
  @PostMapping("/admin/trucks/{id}/document-review")
  ResponseEntity<?> documentReview(@PathVariable String id, HttpServletRequest req)
      throws IOException {
    origin(req);
    ready();
    admin(req);
    ObjectNode b = body(req, 16000);
    return result(200)
        .body(
            change(
                db -> {
                  ObjectNode truck = need(db, "trucks", id);
                  check(b.path("reviewed").isBoolean(), "Specify the review decision.");
                  boolean approved = b.path("reviewed").booleanValue();
                  if (approved) {
                    ObjectNode doc = need(db, "documents", s(b, "documentId"));
                    check(
                        s(doc, "truckId").equals(id) && s(doc, "kind").equals("vehicle"),
                        "Select vehicle evidence for this truck.");
                    truck.put("reviewedDocument", s(doc, "id")).put("documentReviewedAt", now());
                  } else {
                    truck.remove("reviewedDocument");
                    truck.remove("documentReviewedAt");
                  }
                  event(
                      db,
                      "document",
                      id,
                      approved ? "Broker reviewed vehicle document" : "Document review withdrawn");
                  return pick(truck, "id documentReviewedAt");
                }));
  }

  private ObjectNode agreementQuote(ObjectNode db, String token) {
    check(token.matches("[A-Za-z0-9_-]{25,60}"), "Agreement unavailable.", 404);
    ObjectNode quote = find(db, "quotes", "agreementToken", token);
    check(
        quote != null && in(s(quote, "status"), "sent", "accepted"), "Agreement unavailable.", 404);
    return quote;
  }

  private ObjectNode agreementDetails(ObjectNode db, ObjectNode q) {
    ObjectNode details = pick(q, "id customerRate terms notes validUntil");
    details.setAll(
        pick(
            need(db, "loads", s(q, "loadId")),
            "origin destination loadingDate material feet weightMt"));
    return details;
  }

  @GetMapping("/public/agreements/{token}")
  ResponseEntity<?> agreement(@PathVariable String token) {
    ObjectNode db = records(false), q = agreementQuote(db, token);
    return result(200)
        .body(obj("quote", agreementDetails(db, q), "accepted", q.has("customerAgreement")));
  }

  @Transactional
  @PostMapping("/public/agreements/{token}")
  ResponseEntity<?> agree(@PathVariable String token, HttpServletRequest req) throws IOException {
    origin(req);
    ObjectNode input = body(req, 4000);
    String name = field(input, "name", 100);
    check(
        input.path("agree").isBoolean() && input.path("agree").asBoolean() && name.length() >= 2,
        "Enter your name and confirm acceptance.");
    return result(200)
        .body(
            change(
                db -> {
                  ObjectNode q = agreementQuote(db, token);
                  if (!q.has("customerAgreement")) {
                    check(
                        s(q, "status").equals("sent") && s(q, "validUntil").compareTo(today()) >= 0,
                        "Quotation expired or closed.",
                        409);
                    q.set(
                        "customerAgreement",
                        obj(
                            "name",
                            name,
                            "at",
                            now(),
                            "version",
                            "booking-v1",
                            "quote",
                            agreementDetails(db, q)));
                    event(db, "quote", s(q, "id"), "Customer accepted booking terms");
                  }
                  return obj("accepted", true);
                }));
  }
}
