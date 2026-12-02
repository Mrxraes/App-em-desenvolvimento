package com.bruno.MyFinances.dto.chat;

public class SugestaoChat {

    private final String rotulo;
    private final String intencao;

    public SugestaoChat(String rotulo, String intencao) {
        this.rotulo = rotulo;
        this.intencao = intencao;
    }

    public String getRotulo() {
        return rotulo;
    }

    public String getIntencao() {
        return intencao;
    }
}
