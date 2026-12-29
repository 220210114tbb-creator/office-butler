package com.officebuddy;

import javax.imageio.ImageIO;
import javax.swing.*;
import java.awt.*;
import java.awt.event.*;
import java.awt.geom.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * ============================================================================
 * 系统托盘 —— 让 exe 像一个"正常软件"
 * ============================================================================
 *
 * 【为什么不用 AWT 的 PopupMenu】
 *   AWT 的菜单项交给 Windows 原生菜单去画，字体由系统菜单字体决定。
 *   jpackage 打出来的运行时是 jlink 裁剪过的，在这类精简运行时里，
 *   原生菜单经常拿不到中文字体，中文就变成一排"豆腐块"（□□□□）。
 *   而且原生菜单没法给每一项加图标、也没法做圆角和高亮。
 *
 *   所以这里改成 **自己画一个弹出小窗**（JWindow + JPanel）：
 *     · 字体显式指定"微软雅黑"，并逐级回退，保证任何机器都能显示中文；
 *     · 图标用 Java2D 现画线性图标，不依赖任何图片资源；
 *     · 圆角、阴影、悬停高亮都可以精确控制，观感与主流桌面软件一致。
 *
 * 【菜单项对应的真实行为】
 *   显示主界面 → 用默认浏览器以"应用窗口"模式打开界面
 *   安全锁定   → 打开 #/lock，界面进入锁定态，需要 PIN 解锁
 *   帮助与反馈 → 打开 #/help
 *   检查更新   → 请求本机 /api/version 比对版本，托盘气泡提示结果
 *   退出       → 移除托盘图标并结束进程
 * ============================================================================
 */
public final class TraySupport {

    private static TrayIcon icon;
    private static String appUrl = "http://127.0.0.1:47120/index.html";
    private static String appVersion = "1.4.0";
    private static MenuPopup popup;

    private TraySupport() {
    }

    /* ------------------------------------------------------------ 中文字体 */

    /**
     * 找一个能显示中文的字体。
     * 先按常见中文字体名逐个试，都不行就遍历系统字体兜底 —— 
     * 这一步是修掉"中文变方框"的关键。
     */
    private static Font cjkFont(int style, int size) {
        String[] prefer = {
                "Microsoft YaHei UI", "Microsoft YaHei", "微软雅黑",
                "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC",
                "Source Han Sans SC", "WenQuanYi Micro Hei", "SimHei", "SimSun"
        };
        for (String name : prefer) {
            Font f = new Font(name, style, size);
            // 字体不存在时 AWT 会静默回退成 Dialog，用 family 判断是否真的命中
            if (f.getFamily().equalsIgnoreCase("Dialog")) {
                continue;
            }
            if (f.canDisplay('办') && f.canDisplay('管')) {
                return f;
            }
        }
        // 兜底：遍历系统所有字体，找第一个能显示中文的
        for (Font f : GraphicsEnvironment.getLocalGraphicsEnvironment().getAllFonts()) {
            if (f.canDisplay('办') && f.canDisplay('管')) {
                return f.deriveFont(style, size);
            }
        }
        return new Font(Font.DIALOG, style, size);
    }

    /* ------------------------------------------------------------ 图标绘制 */

    private interface IconPainter {
        void paint(Graphics2D g, Color c);
    }

    /** 折线路径：按 x,y 成对传入 */
    private static Path2D.Float path(float... pts) {
        Path2D.Float p = new Path2D.Float();
        if (pts.length < 2) {
            return p;
        }
        p.moveTo(pts[0], pts[1]);
        for (int i = 2; i + 1 < pts.length; i += 2) {
            p.lineTo(pts[i], pts[i + 1]);
        }
        return p;
    }

    /** 统一 18×18 画布、1.6px 圆头描边，风格与参考图一致 */
    private static IconPainter icon(String kind) {
        return (g, c) -> {
            g.setColor(c);
            g.setStroke(new BasicStroke(1.6f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            switch (kind) {
                case "home": {
                    g.draw(path(2.6f, 9.4f, 9f, 4f, 15.4f, 9.4f));
                    g.draw(new RoundRectangle2D.Float(4.5f, 8.6f, 9f, 6.6f, 1.6f, 1.6f));
                    break;
                }
                case "lock": {
                    g.draw(new RoundRectangle2D.Float(4.6f, 8.4f, 8.8f, 6.8f, 1.8f, 1.8f));
                    g.draw(new Arc2D.Float(6.4f, 3.4f, 5.2f, 8.0f, 0, 180, Arc2D.OPEN));
                    g.fill(new Ellipse2D.Float(8.2f, 11.2f, 1.6f, 1.6f));
                    break;
                }
                case "help": {
                    g.draw(new Ellipse2D.Float(2.8f, 2.8f, 12.4f, 12.4f));
                    Font f = g.getFont();
                    g.setFont(f.deriveFont(Font.BOLD, 9.6f));
                    FontMetrics fm = g.getFontMetrics();
                    String q = "?";
                    int tw = fm.stringWidth(q);
                    g.drawString(q, 9 - tw / 2f, 9 + fm.getAscent() / 2f - 1.2f);
                    break;
                }
                case "refresh": {
                    g.draw(new Arc2D.Float(3.2f, 3.2f, 11.6f, 11.6f, 40, 280, Arc2D.OPEN));
                    g.draw(path(12.4f, 2.2f, 14.2f, 4.6f, 11.4f, 5.2f));
                    break;
                }
                case "power": {
                    g.draw(new Arc2D.Float(3.2f, 3.6f, 11.6f, 11.6f, 100, 160, Arc2D.OPEN));
                    g.draw(new Line2D.Float(9f, 2.6f, 9f, 8.2f));
                    break;
                }
                case "exit": {
                    g.draw(new RoundRectangle2D.Float(3.4f, 3.4f, 7.4f, 11.2f, 1.6f, 1.6f));
                    g.draw(new Line2D.Float(11.2f, 9f, 16f, 9f));
                    g.draw(path(13.8f, 6.6f, 16.2f, 9f, 13.8f, 11.4f));
                    break;
                }
                case "feedback":
                default: {
                    g.draw(new RoundRectangle2D.Float(2.8f, 3.4f, 12.4f, 9.4f, 2.4f, 2.4f));
                    g.draw(path(6f, 12.8f, 6f, 15.6f, 9.4f, 12.8f));
                    break;
                }
            }
        };
    }

    /* ------------------------------------------------------------ 弹出菜单 */

    /** 一条菜单项 */
    private static final class Item {
        final String text;
        final String kind;
        final Runnable action;
        final boolean separatorBefore;
        final Color textColor;

        Item(String text, String kind, Color textColor, Runnable action, boolean separatorBefore) {
            this.text = text;
            this.kind = kind;
            this.textColor = textColor;
            this.action = action;
            this.separatorBefore = separatorBefore;
        }
    }

    /**
     * 自绘弹出菜单：圆角白底 + 轻阴影 + 线性图标 + 分隔线 + 悬停高亮
     */
    private static final class MenuPopup {
        private static final int W = 202;
        private static final int ROW = 40;
        private static final int PAD = 7;
        private static final int ICON = 18;
        private static final int GAP = 12;

        private final JWindow win;
        private final MenuPanel panel;
        private final java.util.List<Item> items = new java.util.ArrayList<>();
        private Font font;
        private int hover = -1;
        private boolean translucent;

        MenuPopup() {
            win = new JWindow();
            win.setAlwaysOnTop(true);
            // 每像素透明：能画圆角与投影；不支持时退回不透明
            try {
                if (GraphicsEnvironment.getLocalGraphicsEnvironment()
                        .getDefaultScreenDevice()
                        .isWindowTranslucencySupported(GraphicsDevice.WindowTranslucency.PERPIXEL_TRANSLUCENT)) {
                    win.setBackground(new Color(0, 0, 0, 0));
                    translucent = true;
                }
            } catch (Exception ignored) {
            }

            panel = new MenuPanel();
            win.setContentPane(panel);
            win.setFocusableWindowState(true);
            win.addWindowFocusListener(new WindowAdapter() {
                @Override
                public void windowLostFocus(WindowEvent e) {
                    hideSoon();
                }
            });
            panel.addMouseMotionListener(new MouseMotionAdapter() {
                @Override
                public void mouseMoved(MouseEvent e) {
                    int i = indexAt(e.getY());
                    if (i != hover) {
                        hover = i;
                        panel.repaint();
                    }
                }
            });
            panel.addMouseListener(new MouseAdapter() {
                @Override
                public void mouseExited(MouseEvent e) {
                    hover = -1;
                    panel.repaint();
                }

                @Override
                public void mouseReleased(MouseEvent e) {
                    int i = indexAt(e.getY());
                    if (i >= 0) {
                        Item it = items.get(i);
                        hide();
                        // 先藏菜单再执行动作，避免"检查更新"弹窗被菜单抢焦点
                        SwingUtilities.invokeLater(() -> {
                            try {
                                it.action.run();
                            } catch (Exception ex) {
                                ex.printStackTrace();
                            }
                        });
                    }
                }
            });
            // Esc 关闭
            panel.getInputMap(JComponent.WHEN_IN_FOCUSED_WINDOW)
                    .put(KeyStroke.getKeyStroke(KeyEvent.VK_ESCAPE, 0), "close");
            panel.getActionMap().put("close", new AbstractAction() {
                @Override
                public void actionPerformed(ActionEvent e) {
                    hide();
                }
            });
        }

        void setItems(java.util.List<Item> list) {
            items.clear();
            items.addAll(list);
            panel.setPreferredSize(new Dimension(W, heightOf(items)));
        }

        private int heightOf(java.util.List<Item> list) {
            int h = PAD * 2;
            for (Item it : list) {
                if (it.separatorBefore) {
                    h += 9;
                }
                h += ROW;
            }
            return h;
        }

        /** 命中测试：返回 item 下标或 -1 */
        private int indexAt(int y) {
            int cy = PAD;
            for (int i = 0; i < items.size(); i++) {
                Item it = items.get(i);
                if (it.separatorBefore) {
                    cy += 9;
                }
                if (y >= cy && y < cy + ROW) {
                    return i;
                }
                cy += ROW;
            }
            return -1;
        }

        void showAt(int x, int y) {
            font = cjkFont(Font.PLAIN, 13);
            panel.setPreferredSize(new Dimension(W, heightOf(items)));
            win.pack();
            Dimension d = win.getSize();
            // 贴边修正：靠近屏幕右/下边缘时向内收
            Rectangle scr = GraphicsEnvironment.getLocalGraphicsEnvironment()
                    .getDefaultScreenDevice().getDefaultConfiguration().getBounds();
            if (x + d.width > scr.x + scr.width - 6) {
                x = scr.x + scr.width - d.width - 6;
            }
            if (y + d.height > scr.y + scr.height - 6) {
                y = y - d.height;
            }
            if (y < scr.y + 6) {
                y = scr.y + 6;
            }
            win.setLocation(x, y);
            win.setVisible(true);
            win.toFront();
            win.requestFocus();
            hover = -1;
            panel.repaint();
        }

        void hide() {
            win.setVisible(false);
        }

        private void hideSoon() {
            // 点击菜单项时也会触发 lostFocus，延后一点再关，避免"点了没反应"
            Timer t = new Timer(160, e -> {
                if (!win.isActive() && !win.isFocused()) {
                    hide();
                }
            });
            t.setRepeats(false);
            t.start();
        }

        /** 自绘面板 */
        private final class MenuPanel extends JPanel {
            MenuPanel() {
                setOpaque(!translucent);
                setBackground(Color.WHITE);
            }

            @Override
            protected void paintComponent(Graphics g0) {
                Graphics2D g = (Graphics2D) g0.create();
                g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
                g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);

                int w = getWidth(), h = getHeight();
                if (translucent) {
                    // 轻投影
                    for (int i = 6; i >= 1; i--) {
                        g.setColor(new Color(60, 50, 35, 5));
                        g.fill(new RoundRectangle2D.Float(3 - i * 0.2f, 3 + i * 0.9f,
                                w - 6 + i * 0.4f, h - 6 - i * 0.4f, 14, 14));
                    }
                }
                g.setColor(Color.WHITE);
                g.fill(new RoundRectangle2D.Float(2, 2, w - 4, h - 4, 13, 13));
                g.setColor(new Color(0, 0, 0, 26));
                g.setStroke(new BasicStroke(1f));
                g.draw(new RoundRectangle2D.Float(2.5f, 2.5f, w - 5, h - 5, 13, 13));

                int cy = PAD + 2;
                for (int i = 0; i < items.size(); i++) {
                    Item it = items.get(i);
                    if (it.separatorBefore) {
                        int ly = cy + 4;
                        g.setColor(new Color(0, 0, 0, 22));
                        g.draw(new Line2D.Float(13, ly, w - 13, ly));
                        cy += 9;
                    }
                    boolean on = i == hover;
                    if (on) {
                        g.setColor(new Color(0xFF, 0xF4, 0xD9));
                        g.fill(new RoundRectangle2D.Float(6, cy + 2, w - 12, ROW - 4, 9, 9));
                    }
                    Color fg = it.textColor != null ? it.textColor
                            : (on ? new Color(0x6A, 0x4A, 0x10) : new Color(0x33, 0x30, 0x2B));
                    Color ic = on ? new Color(0xB8, 0x8A, 0x1E) : new Color(0x55, 0x50, 0x48);
                    Graphics2D g2 = (Graphics2D) g.create();
                    g2.translate(6 + 11, cy + (ROW - ICON) / 2f);
                    g2.scale(ICON / 18f, ICON / 18f);
                    g2.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                    icon(it.kind).paint(g2, ic);
                    g2.dispose();
                    g.setColor(fg);
                    g.setFont(font);
                    FontMetrics fm = g.getFontMetrics();
                    int ty = cy + (ROW - fm.getHeight()) / 2 + fm.getAscent();
                    g.drawString(it.text, 6 + 11 + ICON + GAP, ty);
                    cy += ROW;
                }
                g.dispose();
            }
        }
    }

    /* ------------------------------------------------------------ 安装 */

    /** 用代码画一个 32×32 的小黄人托盘图标，避免额外图片依赖 */
    private static Image trayImage() {
        int s = 32;
        BufferedImage img = new BufferedImage(s, s, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        // 身体
        g.setPaint(new GradientPaint(0, 4, new Color(0xFF, 0xDF, 0x6B), 0, 30, new Color(0xF5, 0xC0, 0x37)));
        g.fillRoundRect(2, 4, 28, 26, 12, 12);
        // 耳朵
        g.setColor(new Color(0xF2, 0xC3, 0x3C));
        g.fillOval(1, 2, 8, 9);
        g.fillOval(23, 2, 8, 9);
        // 眼睛
        g.setColor(new Color(0x3A, 0x32, 0x29));
        g.fillRoundRect(10, 12, 4, 8, 2, 2);
        g.fillRoundRect(18, 12, 4, 8, 2, 2);
        // 腮红
        g.setColor(new Color(0xFF, 0xAE, 0xB4));
        g.fillOval(6, 21, 5, 3);
        g.fillOval(21, 21, 5, 3);
        // 高光
        g.setColor(new Color(255, 255, 255, 90));
        g.fillOval(7, 7, 8, 5);
        g.dispose();
        return img;
    }

    /** 从 jar 里读应用图标（如果有），比手画更清晰 */
    private static Image appIcon() {
        try (InputStream in = TraySupport.class.getResourceAsStream("/web/assets/icon-192.png")) {
            if (in != null) {
                BufferedImage src = ImageIO.read(in);
                if (src != null) {
                    return src.getScaledInstance(32, 32, Image.SCALE_SMOOTH);
                }
            }
        } catch (Exception ignored) {
        }
        return trayImage();
    }

    public static void install(String url, int port) {
        appUrl = url;
        install(url, port, appVersion);
    }

    public static void install(String url, int port, String version) {
        appUrl = url;
        appVersion = version;
        // 托盘也必须是"支持中文的 UI 环境"，否则气泡提示同样会乱码
        System.setProperty("awt.useSystemAAFontSettings", "on");
        System.setProperty("swing.aatext", "true");

        if (!SystemTray.isSupported()) {
            System.err.println("[办公小管家] 当前系统不支持托盘，右键菜单不可用");
            return;
        }
        try {
            SystemTray tray = SystemTray.getSystemTray();
            popup = new MenuPopup();

            icon = new TrayIcon(appIcon(), "办公小管家 · 运行中 (" + port + ")");
            icon.setImageAutoSize(true);

            // 左键单击 / 双击 → 直接打开主界面
            icon.addActionListener(e -> BrowserLauncher.open(appUrl));

            // 右键 → 弹出自绘菜单
            icon.addMouseListener(new MouseAdapter() {
                @Override
                public void mousePressed(MouseEvent e) {
                    maybePopup(e);
                }

                @Override
                public void mouseReleased(MouseEvent e) {
                    maybePopup(e);
                }

                private void maybePopup(MouseEvent e) {
                    if (e.isPopupTrigger() || e.getButton() == MouseEvent.BUTTON3) {
                        showMenu(e);
                    }
                }
            });

            tray.add(icon);
        } catch (Exception e) {
            System.err.println("[办公小管家] 托盘图标安装失败: " + e.getMessage());
        }
    }

    private static void showMenu(MouseEvent e) {
        if (popup == null) {
            return;
        }
        java.util.List<Item> list = new java.util.ArrayList<>();
        list.add(new Item("显示主界面", "home", null,
                () -> BrowserLauncher.open(appUrl), false));
        list.add(new Item("安全锁定", "lock", null,
                () -> BrowserLauncher.open(appUrl + "#/lock"), false));
        list.add(new Item("帮助与反馈", "help", null,
                () -> BrowserLauncher.open(appUrl + "#/help"), false));
        list.add(new Item("检查更新", "refresh", null,
                TraySupport::checkUpdate, true));
        list.add(new Item("退出", "exit", new Color(0xC2, 0x4A, 0x34), () -> {
            SystemTray.getSystemTray().remove(icon);
            System.exit(0);
        }, true));
        popup.setItems(list);

        Point p = e.getPoint();
        // 鼠标坐标可能是相对坐标，优先用全局指针位置
        try {
            Point g = MouseInfo.getPointerInfo().getLocation();
            if (g != null) {
                p = g;
            }
        } catch (Exception ignored) {
        }
        popup.showAt(p.x - 6, p.y - 6);
    }

    /* ------------------------------------------------------------ 检查更新 */

    /** 请求本机 /api/version，比较版本号后用托盘气泡给出结果 */
    private static void checkUpdate() {
        new Thread(() -> {
            String latest = appVersion;
            String notes = "";
            try {
                String base = appUrl.substring(0, appUrl.indexOf("/index.html"));
                HttpURLConnection c = (HttpURLConnection) new URL(base + "/api/version").openConnection();
                c.setConnectTimeout(1200);
                c.setReadTimeout(1200);
                String body = readAll(c.getInputStream());
                latest = extract(body, "version", appVersion);
                notes = extract(body, "notes", "");
            } catch (Exception ignored) {
            }
            final String v = latest;
            final String n = notes;
            SwingUtilities.invokeLater(() -> {
                if (icon == null) {
                    return;
                }
                boolean newer = compare(v, appVersion) > 0;
                if (newer) {
                    icon.displayMessage("发现新版本 v" + v,
                            (n.isEmpty() ? "建议更新到最新版本。" : n) + "\n当前 v" + appVersion + " → 最新 v" + v,
                            TrayIcon.MessageType.INFO);
                } else {
                    icon.displayMessage("已是最新版本",
                            "当前 v" + appVersion + "，无需更新。",
                            TrayIcon.MessageType.INFO);
                }
            });
        }, "officebuddy-update-check").start();
    }

    private static String readAll(InputStream in) throws Exception {
        try (InputStream i = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = i.read(buf)) > 0) {
                b.write(buf, 0, n);
            }
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** 极简 JSON 取值，避免为了一个字段引入解析库 */
    private static String extract(String json, String key, String def) {
        String k = "\"" + key + "\"";
        int i = json.indexOf(k);
        if (i < 0) {
            return def;
        }
        int c = json.indexOf(':', i + k.length());
        if (c < 0) {
            return def;
        }
        int q1 = json.indexOf('"', c + 1);
        if (q1 < 0) {
            return def;
        }
        StringBuilder sb = new StringBuilder();
        for (int p = q1 + 1; p < json.length(); p++) {
            char ch = json.charAt(p);
            if (ch == '"') {
                break;
            }
            if (ch == '\\' && p + 1 < json.length()) {
                p++;
                sb.append(json.charAt(p));
            } else {
                sb.append(ch);
            }
        }
        return sb.toString();
    }

    /** 版本号比较：1.3.0 vs 1.10.2 */
    private static int compare(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int xi = i < x.length ? safeInt(x[i]) : 0;
            int yi = i < y.length ? safeInt(y[i]) : 0;
            if (xi != yi) {
                return xi - yi;
            }
        }
        return 0;
    }

    private static int safeInt(String s) {
        try {
            return Integer.parseInt(s.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    /** 供 App 启动时透传（例如把数据目录加入菜单） */
    public static File dataDir() {
        return new File(System.getProperty("user.home"), ".officebuddy");
    }
}
