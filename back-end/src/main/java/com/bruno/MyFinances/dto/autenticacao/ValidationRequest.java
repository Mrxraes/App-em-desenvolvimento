package com.bruno.MyFinances.dto.autenticacao;

public class ValidationRequest {
    
    private String codigo;

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }

    public String getCodigo() {
        return codigo;
    }

    // Dono do código: o back-end confere o código SEMPRE pelo usuário deste e-mail
    private String email;

    public void setEmail(String email) {
        this.email = email;
    }

    public String getEmail() {
        return email;
    }


}
