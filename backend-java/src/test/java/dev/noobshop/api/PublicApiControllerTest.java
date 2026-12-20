package dev.noobshop.api;

import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.noobshop.security.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import java.lang.reflect.Proxy;
import org.junit.jupiter.api.Test;

class PublicApiControllerTest {

    private static HttpServletRequest requestWithAuth(String header) {
        return (HttpServletRequest) Proxy.newProxyInstance(
            HttpServletRequest.class.getClassLoader(),
            new Class<?>[] { HttpServletRequest.class },
            (proxy, method, args) -> "getHeader".equals(method.getName()) ? header : null
        );
    }

    @Test
    void extractsBearerTokens() {
        assertTrue("nsk_abc".equals(TenantContext.bearerToken(requestWithAuth("Bearer nsk_abc"))));
        assertTrue("nsk_abc".equals(TenantContext.bearerToken(requestWithAuth("bearer nsk_abc"))));
    }

    @Test
    void rejectsMissingOrMalformedAuthorization() {
        assertNull(TenantContext.bearerToken(requestWithAuth(null)));
        assertNull(TenantContext.bearerToken(requestWithAuth("Basic abc")));
    }
}
