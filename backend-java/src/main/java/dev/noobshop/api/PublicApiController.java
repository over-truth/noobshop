package dev.noobshop.api;

import dev.noobshop.security.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public API v1 (see openapi.yaml). API key auth: Authorization: Bearer nsk_...
 */
@RestController
@RequestMapping("/api/v1")
public class PublicApiController {

    private final TenantContext tenants;

    public PublicApiController(TenantContext tenants) {
        this.tenants = tenants;
    }

    @GetMapping("/shop")
    public ResponseEntity<Map<String, Object>> shop(HttpServletRequest request) throws Exception {
        return withTenant(request, (connection) -> {
            try (PreparedStatement statement = connection.prepareStatement(
                "select id, name, slug, base_currency, locale, country, plan, order_count from stores")) {
                try (ResultSet row = statement.executeQuery()) {
                    if (!row.next()) return ResponseEntity.notFound().build();
                    Map<String, Object> shop = new LinkedHashMap<>();
                    shop.put("id", row.getString("id"));
                    shop.put("name", row.getString("name"));
                    shop.put("slug", row.getString("slug"));
                    shop.put("baseCurrency", row.getString("base_currency"));
                    shop.put("locale", row.getString("locale"));
                    shop.put("country", row.getString("country"));
                    shop.put("plan", row.getString("plan"));
                    shop.put("orderCount", row.getInt("order_count"));
                    return ResponseEntity.ok(shop);
                }
            }
        });
    }

    @GetMapping("/products")
    public ResponseEntity<Map<String, Object>> products(
            HttpServletRequest request,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String status) throws Exception {
        int capped = Math.max(1, Math.min(100, limit));
        return withTenant(request, (connection) -> {
            String sql = "select id, slug, status, title, created_at from products"
                + (status != null ? " where status = ?" : "")
                + " order by created_at desc limit ?";
            try (PreparedStatement statement = connection.prepareStatement(sql)) {
                int index = 1;
                if (status != null) statement.setString(index++, status);
                statement.setInt(index, capped);
                try (ResultSet rows = statement.executeQuery()) {
                    List<Map<String, Object>> data = new ArrayList<>();
                    while (rows.next()) {
                        Map<String, Object> product = new LinkedHashMap<>();
                        product.put("id", rows.getString("id"));
                        product.put("slug", rows.getString("slug"));
                        product.put("status", rows.getString("status"));
                        product.put("title", rows.getString("title"));
                        product.put("createdAt", rows.getString("created_at"));
                        data.add(product);
                    }
                    return ResponseEntity.ok(Map.of("data", data));
                }
            }
        });
    }

    @GetMapping("/orders")
    public ResponseEntity<Map<String, Object>> orders(
            HttpServletRequest request,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(name = "financial_status", required = false) String financialStatus) throws Exception {
        int capped = Math.max(1, Math.min(100, limit));
        return withTenant(request, (connection) -> {
            String sql = "select id, number, email, currency, total_cents, financial_status, fulfillment_status, placed_at from orders"
                + (financialStatus != null ? " where financial_status = ?" : "")
                + " order by placed_at desc limit ?";
            try (PreparedStatement statement = connection.prepareStatement(sql)) {
                int index = 1;
                if (financialStatus != null) statement.setString(index++, financialStatus);
                statement.setInt(index, capped);
                try (ResultSet rows = statement.executeQuery()) {
                    List<Map<String, Object>> data = new ArrayList<>();
                    while (rows.next()) {
                        Map<String, Object> order = new LinkedHashMap<>();
                        order.put("id", rows.getString("id"));
                        order.put("number", rows.getInt("number"));
                        order.put("email", rows.getString("email"));
                        order.put("currency", rows.getString("currency"));
                        order.put("totalCents", rows.getInt("total_cents"));
                        order.put("financialStatus", rows.getString("financial_status"));
                        order.put("fulfillmentStatus", rows.getString("fulfillment_status"));
                        order.put("placedAt", rows.getString("placed_at"));
                        data.add(order);
                    }
                    return ResponseEntity.ok(Map.of("data", data));
                }
            }
        });
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<Map<String, Object>> order(HttpServletRequest request, @PathVariable String id) throws Exception {
        return withTenant(request, (connection) -> {
            try (PreparedStatement statement = connection.prepareStatement(
                "select id, number, email, currency, subtotal_cents, shipping_cents, discount_cents, total_cents,"
                    + " financial_status, fulfillment_status, note, tags, placed_at"
                    + " from orders where id = ?::uuid")) {
                statement.setString(1, id);
                try (ResultSet row = statement.executeQuery()) {
                    if (!row.next()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "not_found"));
                    Map<String, Object> order = orderMap(row);
                    try (PreparedStatement itemsStmt = connection.prepareStatement(
                        "select title, variant_title, sku, quantity, unit_price_cents, total_cents from order_items where order_id = ?::uuid")) {
                        itemsStmt.setString(1, id);
                        try (ResultSet items = itemsStmt.executeQuery()) {
                            List<Map<String, Object>> lines = new ArrayList<>();
                            while (items.next()) {
                                Map<String, Object> line = new LinkedHashMap<>();
                                line.put("title", items.getString("title"));
                                line.put("variantTitle", items.getString("variant_title"));
                                line.put("sku", items.getString("sku"));
                                line.put("quantity", items.getInt("quantity"));
                                line.put("unitPriceCents", items.getInt("unit_price_cents"));
                                line.put("totalCents", items.getInt("total_cents"));
                                lines.add(line);
                            }
                            order.put("items", lines);
                        }
                    }
                    return ResponseEntity.ok(order);
                }
            }
        });
    }

    @GetMapping("/customers")
    public ResponseEntity<Map<String, Object>> customers(HttpServletRequest request) throws Exception {
        return withTenant(request, (connection) -> {
            try (PreparedStatement statement = connection.prepareStatement(
                "select email, count(*)::int as orders, coalesce(sum(total_cents), 0)::int as spent"
                    + " from orders where financial_status = 'paid' and email is not null"
                    + " group by email order by spent desc limit 200")) {
                try (ResultSet rows = statement.executeQuery()) {
                    List<Map<String, Object>> data = new ArrayList<>();
                    while (rows.next()) {
                        Map<String, Object> customer = new LinkedHashMap<>();
                        customer.put("email", rows.getString("email"));
                        customer.put("orders", rows.getInt("orders"));
                        customer.put("spentCents", rows.getInt("spent"));
                        data.add(customer);
                    }
                    return ResponseEntity.ok(Map.of("data", data));
                }
            }
        });
    }

    @GetMapping("/discounts")
    public ResponseEntity<Map<String, Object>> discounts(HttpServletRequest request) throws Exception {
        return withTenant(request, (connection) -> {
            try (PreparedStatement statement = connection.prepareStatement(
                "select id, code, kind, value, min_subtotal_cents, active, used_count from discounts order by created_at desc")) {
                try (ResultSet rows = statement.executeQuery()) {
                    List<Map<String, Object>> data = new ArrayList<>();
                    while (rows.next()) {
                        Map<String, Object> discount = new LinkedHashMap<>();
                        discount.put("id", rows.getString("id"));
                        discount.put("code", rows.getString("code"));
                        discount.put("kind", rows.getString("kind"));
                        discount.put("value", rows.getInt("value"));
                        discount.put("minSubtotalCents", rows.getInt("min_subtotal_cents"));
                        discount.put("active", rows.getBoolean("active"));
                        discount.put("usedCount", rows.getInt("used_count"));
                        data.add(discount);
                    }
                    return ResponseEntity.ok(Map.of("data", data));
                }
            }
        });
    }

    @GetMapping("/webhooks")
    public ResponseEntity<Map<String, Object>> webhooks(HttpServletRequest request) throws Exception {
        return withTenant(request, (connection) -> {
            try (PreparedStatement statement = connection.prepareStatement(
                "select id, url, topics, active from webhook_endpoints where active = true")) {
                try (ResultSet rows = statement.executeQuery()) {
                    List<Map<String, Object>> data = new ArrayList<>();
                    while (rows.next()) {
                        Map<String, Object> hook = new LinkedHashMap<>();
                        hook.put("id", rows.getString("id"));
                        hook.put("url", rows.getString("url"));
                        hook.put("topics", rows.getString("topics"));
                        hook.put("active", rows.getBoolean("active"));
                        data.add(hook);
                    }
                    return ResponseEntity.ok(Map.of("data", data));
                }
            }
        });
    }

    private static Map<String, Object> orderMap(ResultSet row) throws java.sql.SQLException {
        Map<String, Object> order = new LinkedHashMap<>();
        order.put("id", row.getString("id"));
        order.put("number", row.getInt("number"));
        order.put("email", row.getString("email"));
        order.put("currency", row.getString("currency"));
        order.put("subtotalCents", row.getInt("subtotal_cents"));
        order.put("shippingCents", row.getInt("shipping_cents"));
        order.put("discountCents", row.getInt("discount_cents"));
        order.put("totalCents", row.getInt("total_cents"));
        order.put("financialStatus", row.getString("financial_status"));
        order.put("fulfillmentStatus", row.getString("fulfillment_status"));
        order.put("note", row.getString("note"));
        order.put("tags", row.getString("tags"));
        order.put("placedAt", row.getString("placed_at"));
        return order;
    }

    private interface Handler {
        ResponseEntity<Map<String, Object>> handle(Connection connection) throws Exception;
    }

    private ResponseEntity<Map<String, Object>> withTenant(HttpServletRequest request, Handler handler) throws Exception {
        String token = TenantContext.bearerToken(request);
        if (token == null || !token.startsWith("nsk_")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "unauthorized"));
        }
        TenantContext.Tenant tenant = tenants.fromApiKey(token);
        if (tenant == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "invalid_api_key"));
        }
        return tenants.withStore(tenant.storeId(), handler::handle);
    }
}
