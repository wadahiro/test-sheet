class LoginTest {
    @BeforeEach
    fun resetSessions() {
        sessions.clear()
    }

    @Test
    @DisplayName("LOGIN-001 can log in with a valid ID and password")
    fun logsInWithValidCredentials() {
        val page = browser.login("demo-user", "Passw0rd!")
        assertThat(page.url).endsWith("/dashboard")
    }

    @Test
    @DisplayName("LOGIN-002 a session is issued after login")
    fun sessionIsIssuedAfterLogin() {
        val session = loggedIn("demo-user", "Passw0rd!")
        assertThat(session.expiresAt).isAfter(now())
    }

    private fun loggedIn(user: String, password: String): Session {
        val session = client.login(user, password)
        assertThat(session.token).isNotBlank()
        return session
    }

    @Test
    fun unrelated() {
        assertThat(1).isEqualTo(1)
    }
}
