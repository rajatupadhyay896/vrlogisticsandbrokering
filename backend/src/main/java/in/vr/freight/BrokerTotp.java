package in.vr.freight;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** RFC 6238 defaults used by authenticator apps: SHA-1, six digits, 30 seconds. */
final class BrokerTotp {
  private final byte[] key;

  BrokerTotp(String secret) {
    String encoded = secret.strip().toUpperCase(Locale.ROOT);
    key = encoded.matches("[A-Z2-7]{32}") ? new byte[20] : new byte[0];
    if (!configured()) return;
    int bits = 0, buffer = 0, index = 0;
    for (char c : encoded.toCharArray()) {
      buffer = (buffer << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        key[index++] = (byte) (buffer >>> bits);
      }
    }
  }

  boolean configured() { return key.length != 0; }

  long acceptedStep(String code, long epochSeconds, long lastUsed) {
    if (!configured() || !code.matches("[0-9]{6}")) return -1;
    long current = epochSeconds / 30;
    try {
      Mac mac = Mac.getInstance("HmacSHA1");
      mac.init(new SecretKeySpec(key, "HmacSHA1"));
      for (long step = current + 1; step >= current - 1 && step > lastUsed; step--) {
        byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
        int offset = hash[hash.length - 1] & 15;
        int value = ByteBuffer.wrap(hash, offset, 4).getInt() & Integer.MAX_VALUE;
        String expected = String.format(Locale.ROOT, "%06d", value % 1000000);
        if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
            code.getBytes(StandardCharsets.US_ASCII))) return step;
      }
      return -1;
    } catch (GeneralSecurityException e) {
      throw new IllegalStateException("Authenticator verification unavailable", e);
    }
  }
}
