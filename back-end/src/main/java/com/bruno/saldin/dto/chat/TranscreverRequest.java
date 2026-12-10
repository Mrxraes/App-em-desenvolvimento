package com.bruno.saldin.dto.chat;

/** Áudio gravado no chat, para virar texto. */
public class TranscreverRequest {

    private String token;

    /** O áudio em base64 (sem o prefixo "data:...;base64,"). */
    private String audioBase64;

    /** Tipo do arquivo, ex.: audio/mp4 (Android/iPhone) ou audio/webm (navegador). */
    private String tipoAudio;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getAudioBase64() {
        return audioBase64;
    }

    public void setAudioBase64(String audioBase64) {
        this.audioBase64 = audioBase64;
    }

    public String getTipoAudio() {
        return tipoAudio;
    }

    public void setTipoAudio(String tipoAudio) {
        this.tipoAudio = tipoAudio;
    }
}
