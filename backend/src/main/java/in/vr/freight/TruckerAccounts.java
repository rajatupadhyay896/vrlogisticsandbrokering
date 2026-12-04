package in.vr.freight;

import static in.vr.freight.FreightController.*;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/freight/account")
public class TruckerAccounts extends Records {
  private final JdbcTemplate jdbc;
  private final String service, authorization;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

  public TruckerAccounts(
      JdbcTemplate jdbc,
      @Value("${TWILIO_VERIFY_SERVICE_SID:}") String service,
      @Value("${TWILIO_ACCOUNT_SID:}") String account,
      @Value("${TWILIO_AUTH_TOKEN:}") String secret) {
    this.jdbc = jdbc;
    this.service = service;
    authorization =
        account.isBlank() || secret.isBlank()
            ? ""
            : "Basic "
                + Base64.getEncoder()
                    .encodeToString((account + ":" + secret).getBytes(StandardCharsets.UTF_8));
  }

  @ExceptionHandler(Failure.class)
  ResponseEntity<?> failure(Failure e) {
    return result(e.status).body(obj("error", e.getMessage()));
  }

  private String phone(ObjectNode input) {
    String n = s(input, "phone").strip().replace(" ", "");
    if (n.matches("[6-9][0-9]{9}")) n = "+91" + n;
    check(n.matches("\\+91[6-9][0-9]{9}"), "Enter a valid Indian mobile number.");
    return n;
  }

  // Separate autocommit statements ensure rejected provider calls still consume their budget.
  private void limit(String bucket, int maximum, int seconds) {
    int affected =
        jdbc.update(
            """
            insert into otp_budget(bucket,uses,expires_at) values (?,1,now()+?*interval '1 second')
            on conflict(bucket) do update set uses=case when otp_budget.expires_at<=now()
              then 1 else otp_budget.uses+1 end,expires_at=case when otp_budget.expires_at<=now()
              then excluded.expires_at else otp_budget.expires_at end
            where otp_budget.expires_at<=now() or otp_budget.uses<?
            """,
            digest(bucket),
            seconds,
            maximum);
    check(affected == 1, "Too many requests. Please try later.", 429);
  }

  private void verifyService(String path, String form, String expected, String phone) {
    var request =
        HttpRequest.newBuilder(
                URI.create("https://verify.twilio.com/v2/Services/" + service + "/" + path))
            .timeout(Duration.ofSeconds(10))
            .header("Authorization", authorization)
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(form))
            .build();
    try {
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 429)
        throw new Failure("Too many requests. Please try later.", 429);
      if (expected.equals("approved") && in(String.valueOf(response.statusCode()), "400", "404"))
        throw new Failure("Code invalid or expired.", 400);
      check(response.statusCode() / 100 == 2, "SMS verification is unavailable.", 503);
      var verification = JSON.readTree(response.body());
      check(
          verification != null && expected.equals(verification.path("status").asText())
              && phone.equals(verification.path("to").asText())
              && service.equals(verification.path("service_sid").asText()),
          "Code invalid or expired.",
          400);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new Failure("SMS verification interrupted.", 503);
    } catch (IOException e) {
      throw new Failure("SMS verification is unavailable.", 503);
    }
  }

  private ResponseCookie sessionCookie(String token, int seconds) {
    return ResponseCookie.from("setu_trucker", token)
        .path("/api/freight/account")
        .httpOnly(true)
        .secure(true)
        .sameSite("Strict")
        .maxAge(seconds)
        .build();
  }

  private String fingerprint(HttpServletRequest req) {
    for (Cookie cookie : Optional.ofNullable(req.getCookies()).orElse(new Cookie[0]))
      if (cookie.getName().equals("setu_trucker")) return digest(cookie.getValue());
    return "";
  }

  private String identity(HttpServletRequest req) {
    var phones =
        jdbc.queryForList(
            "select phone from trucker_session where fingerprint=? and expires_at>now()",
            String.class,
            fingerprint(req));
    check(!phones.isEmpty(), "Sign in with your mobile number.", 401);
    return phones.getFirst();
  }

  private ObjectNode profile(String phone) {
    return jdbc.queryForObject(
        "select name,base_city from trucker_profile where phone=?",
        (r, n) -> obj("phone", phone, "name", r.getString(1), "baseCity", r.getString(2)),
        phone);
  }

  @PostMapping({"/send", "/verify"})
  ResponseEntity<?> verify(HttpServletRequest req) throws IOException {
    origin(req);
    check(
        service.matches("VA[0-9a-fA-F]{32}") && !authorization.isEmpty(),
        "SMS verification is unavailable.",
        503);
    ObjectNode input = body(req, 3000);
    String phone = phone(input);
    boolean send = req.getRequestURI().endsWith("/send");
    String op = send ? "send" : "verify";
    String code = s(input, "code");
    if (!send) check(code.matches("[0-9]{4,10}"), "Enter the SMS code.");
    jdbc.update("delete from otp_budget where expires_at<=now()");
    limit(op + "/global", send ? 100 : 600, 3600);
    limit(op + "/ip/" + req.getRemoteAddr(), send ? 30 : 100, 3600);
    limit(op + "/phone/" + phone, send ? 4 : 8, 600);
    String form = "To=" + URLEncoder.encode(phone, StandardCharsets.UTF_8);
    if (send) {
      limit("cooldown/" + phone, 1, 60);
      verifyService("Verifications", form + "&Channel=sms", "pending", phone);
      return result(200).body(obj("sent", true));
    }
    verifyService("VerificationCheck", form + "&Code=" + code, "approved", phone);
    jdbc.update("insert into trucker_profile(phone) values (?) on conflict do nothing", phone);
    jdbc.update(
        "delete from trucker_session where expires_at<=now() or fingerprint=?", fingerprint(req));
    String token = Trips.token();
    jdbc.update(
        "insert into trucker_session values (?,?,now()+interval '1 day')", digest(token), phone);
    return result(200)
        .header("Set-Cookie", sessionCookie(token, 86400).toString())
        .body(profile(phone));
  }

  @GetMapping("/me")
  ResponseEntity<?> me(HttpServletRequest req) {
    return result(200).body(profile(identity(req)));
  }

  @PostMapping("/profile")
  ResponseEntity<?> save(HttpServletRequest req) throws IOException {
    origin(req);
    String phone = identity(req);
    ObjectNode b = body(req, 3000);
    String name = field(b, "name", 100), city = field(b, "baseCity", 100);
    check(name.length() >= 2 && city.length() >= 2, "Enter your name and base city.");
    jdbc.update("update trucker_profile set name=?,base_city=? where phone=?", name, city, phone);
    return result(200).body(profile(phone));
  }

  @PostMapping("/logout")
  ResponseEntity<?> logout(HttpServletRequest req) throws IOException {
    origin(req);
    body(req, 3000);
    jdbc.update("delete from trucker_session where fingerprint=?", fingerprint(req));
    return result(200)
        .header("Set-Cookie", sessionCookie("", 0).toString())
        .body(obj("success", true));
  }
}
