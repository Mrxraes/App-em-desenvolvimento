package com.bruno.MyFinances.Controller;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.dto.ConversarRequest;
import com.bruno.MyFinances.dto.ConversarResponse;
import com.bruno.MyFinances.service.ConversarService;

@RestController
@RequestMapping("/api")
public class ConversarControl {

    private final ConversarService conversarService;

    public ConversarControl(ConversarService conversarService) {
        this.conversarService = conversarService;
    }

    @PostMapping("/conversar")
    public ConversarResponse conversar(@RequestBody ConversarRequest request) {
        return conversarService.conversar(request);
    }
}
