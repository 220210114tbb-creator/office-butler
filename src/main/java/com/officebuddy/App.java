package com.officebuddy;

import javax.swing.*;
import java.awt.*;
import java.io.File;
import java.net.URI;

/**
 * 办公小管家 · 桌面端入口。
 *
 * 职责：
 *  1. 启动内置 HTTP 服务（JDK 自带 com.sun.net.httpserver，零第三方依赖）
 *  2. 用 Edge / Chrome 的“应用窗口模式”打开界面，形成一个没有地址栏的独立桌面软件
 *  3. 服务端口固定优先 47120，被占用时自动顺延
 *
 * 打包：jpackage --type app-image 生成自带 JRE 的绿色 exe，用户无需安装 Java。
 */
public class App {

    /** 应用版本号：与 CFG.version、打包脚本、托盘"检查更新"三处保持一致 */
    public static final String VERSION = "2.9.2";

    /** 端口候选区间，避免与其他软件冲突 */
    private static final int[] PORTS = {47120, 47121, 47122, 47123, 47124, 47125};

    public static void main(String[] args) {
        try {
            UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
            // 高 DPI 适配（Windows 缩放 125%/150% 时不模糊）
            System.setProperty("sun.java2d.uiScale.enabled", "true");
        } catch (Exception ignored) {
        }

        // 单实例：扫描端口区间找到正在运行的本程序实例，直接唤起其窗口后退出，
        // 避免重复启动导致端口冲突与数据打架。用真实端口而非写死 47120，
        // 否则一旦首次启动时 47120 被占用而顺延到 47121+，再次单击就会探测失败而无法进入。
        int runningPort = findRunningPort();
        if (runningPort > 0) {
            BrowserLauncher.open("http://127.0.0.1:" + runningPort + "/index.html");
            return;
        }

        int port = -1;
        WebServer server = null;
        for (int p : PORTS) {
            try {
                server = new WebServer(p);
                server.start();
                port = p;
                break;
            } catch (Exception e) {
                System.err.println("[办公小管家] 端口 " + p + " 不可用，尝试下一个…");
            }
        }
        if (server == null) {
            JOptionPane.showMessageDialog(null,
                    "启动失败：47120-47125 端口全部被占用。\n请关闭占用端口的程序后重试。",
                    "办公小管家", JOptionPane.ERROR_MESSAGE);
            System.exit(1);
            return;
        }

        final String url = "http://127.0.0.1:" + port + "/index.html";
        final int finalPort = port;
        System.out.println("[办公小管家] 已启动: " + url);
        System.out.println("[办公小管家] 数据文件: " + StateStore.file().getAbsolutePath());
        System.out.println("[办公小管家] READY");

        // 自动化/无界面模式：仅起服务，不弹窗（便于脚本测试与二次集成）
        boolean headless = "true".equalsIgnoreCase(System.getProperty("officebuddy.headless"))
                || java.util.Arrays.asList(args).contains("--headless");
        if (headless) {
            Runtime.getRuntime().addShutdownHook(new Thread(server::stop));
            try {
                Thread.currentThread().join();
            } catch (InterruptedException ignored) {
            }
            return;
        }

        // 延迟 400ms 等服务器就绪后拉起窗口
        Timer timer = new Timer(400, e -> openWindow(url, finalPort));
        timer.setRepeats(false);
        timer.start();

        // 系统托盘：可随时重新打开界面 / 退出程序
        TraySupport.install(url, port, VERSION);

        // 兜底：如果 6 秒后浏览器还没起来，弹一个小窗提示（防止“双击没反应”）
        Timer guard = new Timer(6000, e -> {
            if (!BrowserLauncher.launched) {
                SwingUtilities.invokeLater(() -> {
                    JFrame f = new JFrame("办公小管家");
                    f.setAlwaysOnTop(true);
                    f.setSize(430, 210);
                    f.setLocationRelativeTo(null);
                    JPanel p = new JPanel(new BorderLayout(0, 10));
                    p.setBorder(BorderFactory.createEmptyBorder(18, 18, 18, 18));
                    JLabel tip = new JLabel("<html><b>办公小管家 已在后台运行</b><br>"
                            + "浏览器没能自动打开，请手动访问：<br>"
                            + "<font color='#1a73e8'>" + url + "</font><br><br>"
                            + "关闭本窗口不会退出程序，可右键系统托盘图标选择「退出」。</html>");
                    p.add(tip, BorderLayout.CENTER);
                    JButton open = new JButton("用默认浏览器打开");
                    open.addActionListener(a -> {
                        try {
                            Desktop.getDesktop().browse(new URI(url));
                        } catch (Exception ex) {
                            ex.printStackTrace();
                        }
                    });
                    p.add(open, BorderLayout.SOUTH);
                    f.setContentPane(p);
                    f.setVisible(true);
                });
            }
        });
        guard.setRepeats(false);
        guard.start();

        // 保持主线程存活
        Runtime.getRuntime().addShutdownHook(new Thread(server::stop));
        try {
            Thread.currentThread().join();
        } catch (InterruptedException ignored) {
        }
    }

    /** 优先用 Chromium 系浏览器的 app 模式（无地址栏，像原生客户端） */
    private static void openWindow(String url, int port) {
        BrowserLauncher.open(url);
    }

    /** 扫描端口区间，返回正在运行的本程序实例端口；无则返回 -1 */
    private static int findRunningPort() {
        for (int p : PORTS) {
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection)
                        new java.net.URL("http://127.0.0.1:" + p + "/api/health").openConnection();
                c.setConnectTimeout(500);
                c.setReadTimeout(500);
                if (c.getResponseCode() != 200) {
                    continue;
                }
                // 校验响应确实是本程序，避免误判到占用同端口的外部服务
                try (java.io.InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[512];
                    int n = in.read(buf);
                    String body = new String(buf, 0, Math.max(n, 0), java.nio.charset.StandardCharsets.UTF_8);
                    if (body.contains("办公小管家")) {
                        return p;
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return -1;
    }
}
