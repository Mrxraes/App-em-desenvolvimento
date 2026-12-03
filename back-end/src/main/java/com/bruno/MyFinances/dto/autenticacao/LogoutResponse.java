package com.bruno.MyFinances.dto.autenticacao;

/**
 * Resposta de POST /api/logout.
 * sessaoEncerrada = true quando o token foi revogado agora; false se ele já não valia
 * (já revogado, vencido ou desconhecido). Nos dois casos o app pode apagar o token salvo.
 */
public class LogoutResponse {

    private final boolean sessaoEncerrada;

    public LogoutResponse(boolean sessaoEncerrada) {
        this.sessaoEncerrada = sessaoEncerrada;
    }

    public boolean getSessaoEncerrada() {
        return sessaoEncerrada;
    }
}
