import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/**
 * Service HTTP Java SIPARKIR untuk kalkulasi tarif parkir berdasarkan jenis kendaraan dan durasi.
 */
public class SiparkirService {
  public static void main(String[] args) throws Exception {
    HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 8081), 0);

    server.createContext("/health", exchange -> {
      if (handleCorsPreflight(exchange)) return;
      send(exchange, 200, "{\"ok\":true,\"service\":\"Java SIPARKIR\",\"version\":\"2.0\"}");
    });

    server.createContext("/fee", exchange -> {
      if (handleCorsPreflight(exchange)) return;
      int hours = 1;
      String kind = "Motor";
      String query = exchange.getRequestURI().getRawQuery();
      if (query != null) {
        for (String part : query.split("&")) {
          String[] pair = part.split("=", 2);
          if (pair.length != 2) continue;
          String key = URLDecoder.decode(pair[0], StandardCharsets.UTF_8);
          String val = URLDecoder.decode(pair[1], StandardCharsets.UTF_8);
          if (key.equals("hours")) {
            try {
              hours = Integer.parseInt(val);
            } catch (NumberFormatException ignored) {}
          } else if (key.equals("kind")) {
            kind = val.trim();
          }
        }
      }

      hours = Math.max(1, Math.min(720, hours));
      int firstHour;
      int nextHour;
      String normalizedKind;

      if (kind.equalsIgnoreCase("Mobil") || kind.equalsIgnoreCase("Truk")) {
        normalizedKind = kind.equalsIgnoreCase("Truk") ? "Truk" : "Mobil";
        firstHour = 5000;
        nextHour = 0;
      } else if (kind.equalsIgnoreCase("Tamu")) {
        normalizedKind = "Tamu";
        firstHour = 5000;
        nextHour = 0;
      } else {
        normalizedKind = "Motor";
        firstHour = 2000;
        nextHour = 0;
      }

      int fee = firstHour;
      String json = String.format(
        "{\"ok\":true,\"kind\":\"%s\",\"hours\":%d,\"firstHour\":%d,\"nextHour\":%d,\"fee\":%d,\"currency\":\"IDR\"}",
        normalizedKind, hours, firstHour, nextHour, fee
      );
      send(exchange, 200, json);
    });

    server.start();
    System.out.println("Java SIPARKIR aktif di http://127.0.0.1:8081");
  }

  private static boolean handleCorsPreflight(HttpExchange ex) throws IOException {
    if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
      ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
      ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, OPTIONS");
      ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
      ex.sendResponseHeaders(204, -1);
      return true;
    }
    return false;
  }

  private static void send(HttpExchange ex, int status, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
    ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
    ex.sendResponseHeaders(status, bytes.length);
    try (OutputStream os = ex.getResponseBody()) {
      os.write(bytes);
    }
  }
}
