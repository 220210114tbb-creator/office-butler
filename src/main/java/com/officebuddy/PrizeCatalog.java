package com.officebuddy;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;

/**
 * 奖品库（数码新品）目录服务。
 *
 * 设计目标：奖品要"跟着新品发布自动更新"，而不是写死在页面里。
 *
 *  1. 内置一份随版本发布的目录（当前为 2026 Q4 在售机型），保证离线可用；
 *  2. 可通过 -Dofficebuddy.prizes.url=https://.../prizes.json 指向企业 CDN / 运营后台；
 *  3. 缓存 24 小时，过期后自动拉取；拉取失败静默回退到缓存或内置目录；
 *  4. 前端「检查更新」会带 refresh=1 强制刷新。
 *
 * 远程 JSON 结构（数组或 {"items":[...]} 均可）：
 *   [{ "id":"ip18p", "name":"iPhone 18 Pro", "spec":"256GB", "brand":"Apple",
 *      "price":9999, "tier":"S", "kind":"phone", "released":"2026-09-18",
 *      "stock":2, "score":500, "chance":0.0002, "tag":"年度机皇" }]
 */
public final class PrizeCatalog {

    private static final long TTL = 24L * 60 * 60 * 1000;
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    /** 内置目录：2026 Q4 已发布并在售的数码产品（与前端 data.js 保持一致） */
    private static final String BUILTIN_ITEMS = String.join("",
            "[",
            item("ip18p", "iPhone 18 Pro", "256GB · 深空黑", "Apple", 9999, "S", "phone", "2026-09-18", 2, 500, "0.0002", "年度机皇"),
            ",", item("mate90p", "华为 Mate 90 Pro", "12GB+256GB · 曜金黑", "HUAWEI", 6999, "S", "phone", "2026-10-01", 3, 420, "0.0005", "鸿蒙旗舰"),
            ",", item("mi18p", "小米 18 Pro", "12GB+256GB · 雪山粉", "Xiaomi", 5999, "A", "phone", "2026-09-25", 5, 380, "0.0008", "2 亿像素"),
            ",", item("ipadp", "iPad Pro 13″", "M5 · 256GB 无线局域网", "Apple", 9999, "S", "tablet", "2025-10-22", 1, 480, "0", "生产力"),
            ",", item("watch12", "Apple Watch Series 12", "42mm · 蜂窝版", "Apple", 2999, "A", "watch", "2026-09-18", 6, 260, "0.0035", "健康监测"),
            ",", item("airpods3", "AirPods Pro 3", "主动降噪 · USB-C", "Apple", 1899, "B", "buds", "2025-09-10", 12, 180, "0.01", "通勤必备"),
            ",", item("switch2", "Nintendo Switch 2", "马力欧赛车世界 同捆", "Nintendo", 2999, "B", "console", "2025-06-05", 2, 240, "0", "团建神器"),
            ",", item("pocket3", "DJI Osmo Pocket 3", "全能套装", "DJI", 3499, "B", "camera", "2023-10-25", 3, 280, "0", "Vlog 神器"),
            "]");

    private PrizeCatalog() {
    }

    /** 目录版本号，例如 2026 Q4 */
    public static String version() {
        LocalDate now = LocalDate.now();
        int q = (now.getMonthValue() - 1) / 3 + 1;
        return now.getYear() + " Q" + q;
    }

    /** 返回完整响应体（可直接作为 HTTP body） */
    public static synchronized String get(boolean force) {
        File cache = cacheFile();

        if (!force && cache.exists() && System.currentTimeMillis() - cache.lastModified() < TTL) {
            String s = read(cache);
            if (valid(s)) {
                return s;
            }
        }

        String remote = fetchRemote();
        if (remote != null) {
            String items = extractItems(remote);
            if (items != null) {
                String body = build(items, "remote", LocalDate.now().format(DAY));
                write(cache, body);
                return body;
            }
        }

        // 远程不可用：能读缓存就读缓存，否则用内置目录
        if (cache.exists()) {
            String s = read(cache);
            if (valid(s)) {
                return s;
            }
        }
        return build(BUILTIN_ITEMS, "builtin", "2026-11-13");
    }

    // ------------------------------------------------------------------ 内部

    private static String build(String items, String source, String updatedAt) {
        return "{\"version\":\"" + version() + "\","
                + "\"updatedAt\":\"" + updatedAt + "\","
                + "\"source\":\"" + source + "\","
                + "\"nextSync\":\"24 小时后\","
                + "\"items\":" + items + "}";
    }

    private static String item(String id, String name, String spec, String brand, int price,
                               String tier, String kind, String released, int stock,
                               int score, String chance, String tag) {
        return "{\"id\":\"" + id + "\",\"name\":\"" + name + "\",\"spec\":\"" + spec + "\","
                + "\"brand\":\"" + brand + "\",\"price\":" + price + ",\"tier\":\"" + tier + "\","
                + "\"kind\":\"" + kind + "\",\"released\":\"" + released + "\",\"stock\":" + stock + ","
                + "\"score\":" + score + ",\"chance\":" + chance + ",\"tag\":\"" + tag + "\"}";
    }

    private static File cacheFile() {
        File dir = new File(System.getProperty("user.home"), ".officebuddy");
        return new File(dir, "prizes.json");
    }

    private static boolean valid(String s) {
        return s != null && s.contains("\"items\"") && s.trim().endsWith("}");
    }

    private static String fetchRemote() {
        String url = System.getProperty("officebuddy.prizes.url", System.getenv().getOrDefault("OFFICEBUDDY_PRIZES_URL", ""));
        if (url == null || url.trim().isEmpty()) {
            return null;
        }
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(url.trim()).openConnection();
            conn.setConnectTimeout(3500);
            conn.setReadTimeout(4500);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "OfficeBuddy/" + version());
            if (conn.getResponseCode() != 200) {
                return null;
            }
            return read(conn.getInputStream());
        } catch (Exception e) {
            System.out.println("[办公小管家] 奖品库同步失败（离线继续用本地库）: " + e.getMessage());
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    /** 兼容 {"items":[...]} 与纯数组两种上游格式 */
    private static String extractItems(String json) {
        int k = json.indexOf("\"items\"");
        if (k >= 0) {
            int start = json.indexOf('[', k);
            int end = matchArray(json, start);
            return end > start ? json.substring(start, end + 1) : null;
        }
        int start = json.indexOf('[');
        if (start < 0) {
            return null;
        }
        int end = matchArray(json, start);
        return end > start ? json.substring(start, end + 1) : null;
    }

    /** 找到与起始 [ 配对的 ]，忽略字符串内部的括号 */
    private static int matchArray(String s, int start) {
        if (start < 0 || start >= s.length() || s.charAt(start) != '[') {
            return -1;
        }
        int depth = 0;
        boolean inStr = false;
        for (int i = start; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inStr) {
                if (c == '\\') {
                    i++;
                } else if (c == '"') {
                    inStr = false;
                }
                continue;
            }
            if (c == '"') {
                inStr = true;
            } else if (c == '[') {
                depth++;
            } else if (c == ']') {
                depth--;
                if (depth == 0) {
                    return i;
                }
            }
        }
        return -1;
    }

    private static String read(File f) {
        try {
            return Files.readString(f.toPath(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private static String read(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[4096];
        int n;
        while ((n = in.read(chunk)) > 0) {
            buf.write(chunk, 0, n);
        }
        in.close();
        return new String(buf.toByteArray(), StandardCharsets.UTF_8);
    }

    private static void write(File f, String body) {
        try {
            File dir = f.getParentFile();
            if (dir != null && !dir.exists()) {
                dir.mkdirs();
            }
            Files.writeString(f.toPath(), body, StandardCharsets.UTF_8);
        } catch (Exception e) {
            // 缓存写不进去不影响主流程
        }
    }

    /** 供构建脚本自检：打印当前目录版本与条数 */
    public static void main(String[] args) {
        String body = get(true);
        int count = body.split("\"id\":").length - 1;
        System.out.println("version=" + version() + " items=" + count + " bytes=" + body.length());
        System.out.println("source=" + (body.contains("\"source\":\"remote\"") ? "remote" : "builtin"));
        System.out.println("date=" + YearMonth.now());
    }
}
