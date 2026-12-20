package dev.noobshop.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class TenantContextTest {

    @Test
    void hashesApiKeysDeterministically() throws Exception {
        String a = TenantContext.sha256Hex("nsk_example");
        String b = TenantContext.sha256Hex("nsk_example");
        assertEquals(a, b);
        assertEquals(64, a.length());
        assertTrue(a.matches("[0-9a-f]{64}"));
    }

    @Test
    void differentKeysHashDifferently() throws Exception {
        assertTrue(!TenantContext.sha256Hex("nsk_a").equals(TenantContext.sha256Hex("nsk_b")));
    }
}
