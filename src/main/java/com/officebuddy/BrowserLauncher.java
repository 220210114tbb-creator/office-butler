package com.officebuddy;

import java.awt.Desktop;
import java.io.File;
import java.net.URI;

/**
 * 浏览器启动器：优先使用 Edge / Chrome 的 --app 模式，
 * 得到“无地址栏、无标签栏”的独立窗口，观感与原生桌面软件一致。
 */
public final class BrowserLauncher {

    /** 是否已成功拉起窗口（供 App 的兜底提示判断） */
    public static volatile boolean launched = false;

    private static final String[] CANDIDATES = {
            "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
            "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
            "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
            "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
            System.getenv("LOCALAPPDATA") + "\\Google\\Chrome\\Application\\chrome.exe",
            "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"
    };

    private BrowserLauncher() {
    }

    public static void open(String url) {
        // 固定使用同一个专用 profile 目录，而不是轮换。
        // 这样第二次、第三次……启动时，Edge 检测到该 profile 已有实例，
        // 会把 --app 请求转发过去并「聚焦 / 重开」已有的应用窗口，
        // 正好实现「程序在托盘运行未退出时，单击图标重新进入主界面」。
        // （旧实现按 0~3 轮换 profile：每次开一个全新且无状态的窗口；更糟的是
        //   双击 exe 会启动全新 JVM，轮换序号归零后撞上首个实例残留，导致打不开。）
        File profile = new File(System.getProperty("user.home"),
                ".officebuddy\\browser\\app");
        if (!profile.exists()) {
            profile.mkdirs();
        }
        for (String path : CANDIDATES) {
            if (path == null) {
                continue;
            }
            File exe = new File(path);
            if (!exe.isFile()) {
                continue;
            }
            try {
                new ProcessBuilder(
                        exe.getAbsolutePath(),
                        "--app=" + url,
                        "--user-data-dir=" + profile.getAbsolutePath(),
                        "--window-size=468,900",
                        "--no-first-run",
                        "--no-default-browser-check",
                        "--disable-features=Translate,MediaRouter",
                        "--allow-file-access-from-files"
                ).start();
                launched = true;
                return;
            } catch (Exception e) {
                System.err.println("[办公小管家] 启动 " + exe.getName() + " 失败: " + e.getMessage());
            }
        }
        // 兜底：系统默认浏览器
        try {
            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().browse(new URI(url));
                launched = true;
            }
        } catch (Exception e) {
            System.err.println("[办公小管家] 无法打开浏览器: " + e.getMessage());
        }
    }
}
