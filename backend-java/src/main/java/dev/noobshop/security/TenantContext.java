package dev.noobshop.security;

import jakarta.servlet.http.HttpServletRequest;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.stereotype.Component;

/**
 * Resolves the tenant for a request and exposes it to the database layer.
 *
 * <p>Every tenant-scoped query runs inside a transaction that sets the
 * {@code app.store_id} session variable read by the Postgres row-level
 * security policies (same policies as the TypeScript prototype).
 */
@Component
public class TenantContext {

    public record Tenant(String storeId, String source) {}

    private final DataSource dataSource;

    public TenantContext(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /** Resolves a store from a public API key ({@code nsk_...}). */
    public Tenant fromApiKey(String rawKey) throws Exception {
        String prefix = rawKey.length() >= 12 ? rawKey.substring(0, 12) : rawKey;
        String hash = sha256Hex(rawKey);
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(
                 "select noobshop_store_for_api_key(?, ?)")) {
            statement.setString(1, prefix);
            statement.setString(2, hash);
            try (ResultSet rows = statement.executeQuery()) {
                if (rows.next()) {
                    String storeId = rows.getString(1);
                    if (storeId != null) return new Tenant(storeId, "api_key");
                }
            }
        }
        return null;
    }

    /** Runs {@code work} inside a transaction scoped to one store. */
    public <T> T withStore(String storeId, TenantWork<T> work) throws Exception {
        UUID.fromString(storeId); // validate before interpolating into SQL
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try (PreparedStatement set = connection.prepareStatement("select set_config('app.store_id', ?, true)")) {
                set.setString(1, storeId);
                set.execute();
            }
            try {
                T result = work.run(connection);
                connection.commit();
                return result;
            } catch (Exception error) {
                connection.rollback();
                throw error;
            }
        }
    }

    public static String sha256Hex(String value) throws Exception {
        var digest = java.security.MessageDigest.getInstance("SHA-256");
        byte[] hash = digest.digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        var builder = new StringBuilder();
        for (byte b : hash) builder.append(String.format("%02x", b));
        return builder.toString();
    }

    public static String bearerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) return null;
        return header.substring(7).trim();
    }

    @FunctionalInterface
    public interface TenantWork<T> {
        T run(Connection connection) throws Exception;
    }
}
