package com.officebuddy;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;

/**
 * 内置 HTTP 服务：静态资源来自 jar 内的 /web 目录，接口为纯 JSON。
 *
 * 接口一览（单人存档类）：
 *   GET  /api/health                     健康检查
 *   GET  /api/state                      取回本设备业务状态
 *   POST /api/state                      保存本设备业务状态
 *   GET  /api/robot/plan?type=&from=&to= 机器人任务规划（Java 端算法）
 *   GET  /api/prizes                    数码奖品库（24h 缓存 + 远程自动同步）
 *   GET  /api/clock                      服务器时间（用于校时）
 *
 * 接口一览（多人共享类，详见 SocialStore 顶部注释）：
 *   GET  /api/session?emp=               当前员工 + 在线人数 + 花名册规模
 *   GET  /api/gym/rooms?date=&emp=       全部健身房房间 + 每时段占用情况（全员可见）
 *   POST /api/gym/book?room=&date=&slot=&emp=    预约（冲突返回 409 + TAKEN）
 *   POST /api/gym/cancel?room=&date=&slot=&emp=  取消自己的预约
 *   GET  /api/feed?limit=                园区动态（所有员工可见）
 *   POST /api/feed?emp=&tag=&text=       发布动态
 *   POST /api/feed/like?id=              点赞
 *   GET  /api/food/menu?date=            当日菜单规则（同日全公司一致）
 *   POST /api/food/order?emp=&total=&items=      下单，返回取餐号与队列
 *   GET  /api/food/orders?emp=           我的订单
 *   GET  /api/lottery/state?emp=&date=   今日是否已抽（每人每天 1 次）
 *   POST /api/lottery/draw?emp=&date=&prize=&score=  抽奖落库（服务端强校验）
 *   GET  /api/lottery/today?date=        今日已抽人数
 *
 * 【接入公司正式后端时】前端只依赖上面这些路径与字段，
 * 把本类换成 Spring Boot Controller、把 SocialStore 换成数据库实现即可，
 * 前端只需修改 CFG.api 的基址；身份从 emp 参数改为 SSO Token（见 SocialStore 注释）。
 */
public class WebServer {

    private final HttpServer server;
    private final int port;

    public WebServer(int port) throws IOException {
        this.port = port;
        this.server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        this.server.createContext("/", this::handle);
        this.server.setExecutor(Executors.newFixedThreadPool(8));
    }

    public void start() {
        server.start();
    }

    public void stop() {
        server.stop(0);
    }

    private void handle(HttpExchange ex) throws IOException {
        String rawPath = ex.getRequestURI().getPath();
        String method = ex.getRequestMethod();
        try {
            if (rawPath.startsWith("/api/")) {
                handleApi(ex, rawPath, method);
                return;
            }
            serveStatic(ex, rawPath);
        } catch (Exception e) {
            e.printStackTrace();
            send(ex, 500, "application/json", ("{\"ok\":false,\"error\":\"" + e.getMessage() + "\"}")
                    .getBytes(StandardCharsets.UTF_8));
        }
    }

    // ------------------------------------------------------------------ API

    private void handleApi(HttpExchange ex, String path, String method) throws IOException {
        Map<String, String> q = query(ex.getRequestURI().getRawQuery());

        switch (path) {
            case "/api/health":
                send(ex, 200, "application/json", json("{\"ok\":true,\"app\":\"办公小管家\",\"version\":\""
                        + App.VERSION + "\",\"port\":" + port + "}"));
                return;

            // 版本信息：桌面端托盘的"检查更新"就调这个接口
            case "/api/version":
                send(ex, 200, "application/json", json(BizStore.version()));
                return;

            case "/api/state":
                if ("POST".equalsIgnoreCase(method)) {
                    String body = readBody(ex);
                    boolean ok = StateStore.write(body);
                    send(ex, 200, "application/json", json("{\"ok\":" + ok + ",\"bytes\":" + body.length() + "}"));
                } else {
                    send(ex, 200, "application/json", json(StateStore.read()));
                }
                return;

            case "/api/robot/plan": {
                int floor = parseInt(q.get("floor"), 12);
                String result = RobotPlanner.plan(q.get("type"), q.get("from"), q.get("to"), q.get("robot"), floor);
                send(ex, 200, "application/json", json(result));
                return;
            }

            case "/api/prizes": {
                boolean force = "1".equals(q.get("refresh")) || "true".equalsIgnoreCase(q.get("refresh"));
                send(ex, 200, "application/json", json(PrizeCatalog.get(force)));
                return;
            }

            case "/api/clock":
                send(ex, 200, "application/json", json("{\"now\":" + System.currentTimeMillis() + "}"));
                return;

            /* ---------------------------------------------- 多人共享接口 */

            // 当前登录员工：正式环境改为从 Authorization 头解析 SSO 身份
            case "/api/session":
                send(ex, 200, "application/json", json(SocialStore.session(q.get("emp"))));
                return;

            // 房间 + 时段占用，所有员工看到的是同一份
            case "/api/gym/rooms":
                send(ex, 200, "application/json", json(SocialStore.gymRooms(q.get("date"), q.get("emp"))));
                return;

            // 预约：先到先得，冲突返回 409，前端据此提示"房间已预约"
            case "/api/gym/book": {
                String r = SocialStore.gymBook(q.get("room"), q.get("date"), q.get("slot"), q.get("emp"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 409, "application/json", json(r));
                return;
            }

            case "/api/gym/cancel": {
                String r = SocialStore.gymCancel(q.get("room"), q.get("date"), q.get("slot"), q.get("emp"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 400, "application/json", json(r));
                return;
            }

            // 园区动态：全员可见的公共反馈墙
            case "/api/feed":
                if ("POST".equalsIgnoreCase(method)) {
                    String r = SocialStore.addFeed(q.get("emp"), q.get("tag"), q.get("text"), q.get("anon"));
                    send(ex, r.startsWith("{\"ok\":true") ? 200 : 400, "application/json", json(r));
                } else {
                    send(ex, 200, "application/json", json(SocialStore.feed(q.get("limit"))));
                }
                return;

            case "/api/feed/like": {
                String r = SocialStore.likeFeed(q.get("id"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 404, "application/json", json(r));
                return;
            }

            case "/api/food/menu":
                send(ex, 200, "application/json", json(SocialStore.foodMenu(q.get("date"))));
                return;

            case "/api/food/order":
                send(ex, 200, "application/json", json(SocialStore.foodOrder(q.get("emp"), q.get("total"), q.get("items"))));
                return;

            case "/api/food/orders":
                send(ex, 200, "application/json", json(SocialStore.foodOrders(q.get("emp"))));
                return;

            case "/api/lottery/state":
                send(ex, 200, "application/json", json(SocialStore.lotteryState(q.get("emp"), q.get("date"))));
                return;

            case "/api/lottery/draw": {
                String r = SocialStore.lotteryDraw(q.get("emp"), q.get("date"), q.get("prize"), q.get("score"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 409, "application/json", json(r));
                return;
            }

            case "/api/lottery/today":
                send(ex, 200, "application/json", json(SocialStore.lotteryToday(q.get("date"))));
                return;

            /* ---------------------------------------------- 行政业务（V1.3） */

            // 资源预约：会议室 / 公务车辆 / 共享工位 / 停车位 / 设备借用
            case "/api/res/list":
                send(ex, 200, "application/json",
                        json(BizStore.resList(q.get("type"), q.get("date"), q.get("emp"))));
                return;

            case "/api/res/book": {
                String r = BizStore.resBook(q.get("rid"), q.get("date"), q.get("slots"),
                        q.get("emp"), q.get("purpose"), q.get("invitees"), q.get("series"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 409, "application/json", json(r));
                return;
            }

            case "/api/res/cancel": {
                String r = BizStore.resCancel(q.get("id"), q.get("emp"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 400, "application/json", json(r));
                return;
            }

            case "/api/res/mine":
                send(ex, 200, "application/json", json(BizStore.resMine(q.get("emp"))));
                return;

            case "/api/res/stats":
                send(ex, 200, "application/json", json(BizStore.resStats()));
                return;

            // 审批：请假 / 报销 / 用印 / 采购 / 领用 / 报修 + 低代码表单
            case "/api/approval/types":
                send(ex, 200, "application/json", json(BizStore.apTypes(q.get("emp"))));
                return;

            case "/api/approval/submit": {
                String r = BizStore.apSubmit(q.get("emp"), q.get("type"), q.get("title"),
                        q.get("amount"), q.get("days"), q.get("reason"),
                        q.get("extra"), q.get("fields"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 400, "application/json", json(r));
                return;
            }

            case "/api/approval/list":
                send(ex, 200, "application/json",
                        json(BizStore.apList(q.get("emp"), q.get("scope"))));
                return;

            case "/api/approval/act": {
                String r = BizStore.apAct(q.get("id"), q.get("emp"), q.get("action"), q.get("note"), q.get("to"));
                send(ex, r.startsWith("{\"ok\":true") ? 200 : 400, "application/json", json(r));
                return;
            }

            // 待办聚合：所有流程集中一处
            case "/api/todo":
                send(ex, 200, "application/json", json(BizStore.todo(q.get("emp"))));
                return;

            // 工单报修
            case "/api/ticket/create":
                send(ex, 200, "application/json", json(BizStore.ticketCreate(q.get("emp"),
                        q.get("kind"), q.get("title"), q.get("desc"), q.get("urgent"))));
                return;

            case "/api/ticket/list":
                send(ex, 200, "application/json",
                        json(BizStore.ticketList(q.get("emp"), q.get("scope"))));
                return;

            case "/api/ticket/act":
                send(ex, 200, "application/json",
                        json(BizStore.ticketAct(q.get("id"), q.get("emp"), q.get("action"))));
                return;

            // 公告公示：发布 / 已读 / 确认 / 转待办
            case "/api/notice/list":
                send(ex, 200, "application/json",
                        json(BizStore.noticeList(q.get("emp"), q.get("scope"))));
                return;

            case "/api/notice/get":
                send(ex, 200, "application/json",
                        json(BizStore.noticeGet(q.get("id"), q.get("emp"))));
                return;

            case "/api/notice/read":
                send(ex, 200, "application/json",
                        json(BizStore.noticeRead(q.get("id"), q.get("emp"))));
                return;

            case "/api/notice/confirm":
                send(ex, 200, "application/json",
                        json(BizStore.noticeConfirm(q.get("id"), q.get("emp"))));
                return;

            case "/api/notice/publish":
                send(ex, 200, "application/json", json(BizStore.noticePublish(q.get("emp"),
                        q.get("title"), q.get("cat"), q.get("scope"), q.get("dept"),
                        q.get("body"), q.get("top"), q.get("needConfirm"),
                        q.get("draft"), q.get("publishAt"))));
                return;

            case "/api/notice/todo":
                send(ex, 200, "application/json",
                        json(BizStore.noticeToTodo(q.get("id"), q.get("emp"))));
                return;

            // 管理看板
            case "/api/dashboard":
                send(ex, 200, "application/json", json(BizStore.dashboard(q.get("emp"))));
                return;

            // 组织架构通讯录
            case "/api/org":
                send(ex, 200, "application/json", json(BizStore.org(q.get("emp"))));
                return;

            // 个人资料与头像
            case "/api/profile":
                send(ex, 200, "application/json", json(BizStore.profile(q.get("emp"))));
                return;

            case "/api/profile/avatar":
                // 头像 dataURL 可能 40KB，走 POST body（form-encoded）而非 URL query，
                // 避免超长 URL 被截断或拒绝
                send(ex, 200, "application/json",
                        json(BizStore.setAvatar(param(q, ex, "emp"), param(q, ex, "data"))));
                return;

            // 头像审核状态 / 图片审核台
            case "/api/profile/avatar/status":
                send(ex, 200, "application/json", json(BizStore.avatarStatus(q.get("emp"))));
                return;

            case "/api/avatar/audits":
                send(ex, 200, "application/json", json(BizStore.avatarAudits(q.get("emp"))));
                return;

            case "/api/avatar/audit/review":
                send(ex, 200, "application/json",
                        json(BizStore.avatarAuditReview(param(q, ex, "id"), param(q, ex, "decision"))));
                return;

            // 低代码表单
            case "/api/forms/create":
                send(ex, 200, "application/json", json(BizStore.formCreate(q.get("name"),
                        q.get("icon"), q.get("flow"), q.get("fields"))));
                return;

            default:
                send(ex, 404, "application/json", json("{\"ok\":false,\"error\":\"接口不存在\"}"));
        }
    }

    // -------------------------------------------------------------- 静态资源

    private void serveStatic(HttpExchange ex, String path) throws IOException {
        if ("/".equals(path) || path.isEmpty()) {
            path = "/index.html";
        }
        String res = "/web" + path;
        InputStream in = WebServer.class.getResourceAsStream(res);
        if (in == null) {
            // 单页应用兜底
            in = WebServer.class.getResourceAsStream("/web/index.html");
            if (in == null) {
                send(ex, 404, "text/plain; charset=utf-8", "资源缺失: 请确认 web 目录已打进 jar".getBytes(StandardCharsets.UTF_8));
                return;
            }
        }
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) > 0) {
            buf.write(chunk, 0, n);
        }
        in.close();
        byte[] data = buf.toByteArray();

        ex.getResponseHeaders().add("Cache-Control", "no-cache, no-store, must-revalidate");
        ex.getResponseHeaders().add("X-Content-Type-Options", "nosniff");
        send(ex, 200, mime(path), data);
    }

    private static String mime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".json")) return "application/json; charset=utf-8";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    // ----------------------------------------------------------------- 工具

    private static byte[] json(String s) {
        // 前端可能把中文直接写进 JSON，这里统一按 UTF-8 输出即可
        return s.getBytes(StandardCharsets.UTF_8);
    }

    private static void send(HttpExchange ex, int code, String contentType, byte[] body) throws IOException {
        ex.getResponseHeaders().add("Content-Type", contentType);
        ex.sendResponseHeaders(code, body.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(body);
        }
    }

    private static String readBody(HttpExchange ex) throws IOException {
        InputStream in = ex.getRequestBody();
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) > 0) {
            buf.write(chunk, 0, n);
        }
        return new String(buf.toByteArray(), StandardCharsets.UTF_8);
    }

    /** 参数读取：优先 URL query，其次 POST body（application/x-www-form-urlencoded） */
    private static String param(Map<String, String> q, HttpExchange ex, String key) {
        if (q.containsKey(key)) {
            return q.get(key);
        }
        try {
            String body = readBody(ex);
            if (body == null || body.isEmpty()) {
                return q.get(key);
            }
            for (String pair : body.split("&")) {
                int i = pair.indexOf('=');
                if (i < 0) {
                    continue;
                }
                String k = URLDecoder.decode(pair.substring(0, i), "UTF-8");
                if (key.equals(k)) {
                    return URLDecoder.decode(pair.substring(i + 1), "UTF-8");
                }
            }
        } catch (Exception ignored) {
        }
        return q.get(key);
    }

    private static Map<String, String> query(String raw) {
        Map<String, String> map = new HashMap<>();
        if (raw == null || raw.isEmpty()) {
            return map;
        }
        for (String pair : raw.split("&")) {
            int i = pair.indexOf('=');
            if (i < 0) {
                continue;
            }
            try {
                String k = URLDecoder.decode(pair.substring(0, i), "UTF-8");
                String v = URLDecoder.decode(pair.substring(i + 1), "UTF-8");
                map.put(k, v);
            } catch (Exception ignored) {
            }
        }
        return map;
    }

    private static int parseInt(String s, int def) {
        try {
            return Integer.parseInt(s.trim());
        } catch (Exception e) {
            return def;
        }
    }
}
