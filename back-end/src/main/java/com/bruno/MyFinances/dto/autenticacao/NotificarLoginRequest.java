package com.bruno.MyFinances.dto.autenticacao;

/**
 * Corpo de POST /api/notificarLogin, enviado pela tela inicial logo após o login.
 *
 * plataforma      -> android | ios | web
 * sistema         -> ex.: "Android 14", "iOS 18.1", "Windows"
 * modelo          -> ex.: "Samsung SM-S911B" (vazio quando o sistema não informa)
 * nomeDispositivo -> nome dado ao aparelho pelo dono (ex.: "Galaxy do Bruno")
 * navegador       -> só na web (ex.: "Chrome")
 */
public class NotificarLoginRequest {

    private String token;
    private String plataforma;
    private String sistema;
    private String modelo;
    private String nomeDispositivo;
    private String navegador;

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getPlataforma() { return plataforma; }
    public void setPlataforma(String plataforma) { this.plataforma = plataforma; }

    public String getSistema() { return sistema; }
    public void setSistema(String sistema) { this.sistema = sistema; }

    public String getModelo() { return modelo; }
    public void setModelo(String modelo) { this.modelo = modelo; }

    public String getNomeDispositivo() { return nomeDispositivo; }
    public void setNomeDispositivo(String nomeDispositivo) { this.nomeDispositivo = nomeDispositivo; }

    public String getNavegador() { return navegador; }
    public void setNavegador(String navegador) { this.navegador = navegador; }
}
