package com.bruno.MyFinances.dto.autenticacao;

/** Corpo de POST /api/trocarCodigoLogin: o código de uso único que veio no link. */
public class TrocarCodigoLoginRequest {

    private String codigo;

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }
}
