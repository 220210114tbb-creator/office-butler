package com.officebuddy;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * ============================================================================
 * 办公小管家 · 共享数据层（多员工同时使用）
 * ============================================================================
 *
 * 【为什么需要这一层】
 *   原来的 /api/state 是"一台设备一份存档"，只适合单人使用。
 *   一旦全公司 50+ 员工同时用，就必须有"一份所有人共享的数据"：
 *     · 健身房的某间房某时段被谁约了 —— 别人要能立刻看到，且不能重复预约；
 *     · 园区动态（公告/反馈）—— 发布后所有员工可见；
 *     · 食堂订单 —— 全公司共用一个出餐队列，取餐号不能重复；
 *     · 抽奖 —— 每人每天只能抽一次，必须由服务端判定，防止换设备重抽。
 *
 * 【当前实现（测试阶段）】
 *   单进程内存 + 一个 TSV 文本文件落盘：%USERPROFILE%\.officebuddy\social.db
 *   并发用 synchronized 串行化，50 人量级完全够用；重启不丢数据。
 *   演示阶段还没有别的员工登录，因此"其他人的预约"由日期种子确定性生成
 *   （见 seededBooking），保证任何客户端看到的占用情况完全一致。
 *
 * 【正式接入公司系统时怎么改】（重要）
 *   1. 身份：现在用 URL 参数 emp=E0128 模拟登录态。
 *      正式环境改为网关注入的 Header，例如 Authorization: Bearer <SSO token>，
 *      由 SSO 换出工号后调用本类同名方法即可，前端只需要改 Net.emp 的来源。
 *   2. 存储：把 readDb()/writeDb() 换成数据库访问（MySQL / PostgreSQL）：
 *        gym_booking(room_id, book_date, slot) 建唯一索引，插入冲突即"已被预约"，
 *        天然解决并发抢同一时段的问题（比现在的 synchronized 更可靠）。
 *   3. 接口：本类的每个 public 方法对应 WebServer 里的一个 /api/* 路由，
 *      换成 Spring Boot 时把方法体搬进 Controller、把 TSV 换成 Repository 即可，
 *      返回的 JSON 字段保持不变，前端无需改动。
 *   4. 推送：正式环境建议加 WebSocket / SSE（/api/stream），
 *      有人预约成功就向同房间的在线用户推一条，当前用前端 30s 轮询兜底。
 * ============================================================================
 */
public final class SocialStore {

    private static final Object LOCK = new Object();
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    /* ------------------------------------------------------------ 花名册 */

    /** 演示账号：当前设备对应的员工（正式环境由 SSO 决定） */
    public static final String ME = "E0128";

    private static final String[] SURNAME = {
            "王", "李", "张", "刘", "陈", "杨", "赵", "黄", "周", "吴", "徐", "孙", "马", "朱", "胡",
            "郭", "何", "高", "林", "罗", "郑", "梁", "谢", "宋", "唐", "许", "邓", "冯", "韩", "曹"
    };
    private static final String[] GIVEN = {
            "一诺", "子豪", "墨", "雅", "思远", "阳", "一鸣", "桐", "昊", "雨",
            "晓", "宁", "嘉禾", "若曦", "天佑", "沐辰", "亦然", "书航", "可欣", "铭泽"
    };
    private static final String[] DEPT = {
            "研发中心", "产品设计部", "销售中心", "市场部", "行政人事部", "财务部",
            "法务部", "客户成功部", "供应链中心", "质量部", "机器人实验室"
    };

    /** 52 人花名册：E0101 ~ E0152，其中 E0128 是当前演示账号（肖正宏） */
    private static final Map<String, String[]> STAFF = new LinkedHashMap<>();

    static {
        int seq = 0;
        for (int i = 0; i < 52; i++) {
            String id = String.format("E%04d", 101 + i);
            String name;
            String dept;
            if (id.equals(ME)) {
                name = "肖正宏";
                dept = "研发中心";
            } else {
                name = SURNAME[seq % SURNAME.length] + GIVEN[(seq * 7 + 3) % GIVEN.length];
                dept = DEPT[(seq * 5 + 2) % DEPT.length];
            }
            String seat = id.equals(ME)
                    ? "A 座 12F-08"
                    : String.format("%c 座 %dF-%02d", (i % 2 == 0 ? 'A' : 'B'), 3 + (i % 10), 1 + (i % 28));
            STAFF.put(id, new String[]{name, dept, seat});
            seq++;
        }
    }

    /* ------------------------------------------------------------ 健身房 */

    /** 可预约的房间：id / 名称 / 楼层 / 面积 / 容纳 / 类型 / 器械 */
    private static final String[][] ROOMS = {
            {"GYM-01", "力量训练间", "A 座 3F", "120㎡", "6", "力量", "深蹲架 ×2 · 卧推凳 ×3 · 哑铃 2-40kg"},
            {"GYM-02", "有氧运动间", "A 座 3F", "150㎡", "8", "有氧", "跑步机 ×6 · 椭圆机 ×4 · 划船机 ×2"},
            {"GYM-03", "私教 1 号间", "A 座 3F", "28㎡", "2", "私教", "可调哑铃 · 训练凳 · 全身镜"},
            {"GYM-04", "团操房", "A 座 3F", "180㎡", "20", "团课", "音响 · 投影 · 瑜伽垫 ×20"},
            {"GYM-05", "瑜伽冥想室", "A 座 3F", "90㎡", "12", "瑜伽", "地暖 · 香薰机 · 辅具柜"},
            {"GYM-06", "拉伸恢复区", "A 座 3F", "60㎡", "6", "恢复", "泡沫轴 · 筋膜枪 · 拉伸架"},
            {"GYM-07", "乒乓 & 台球间", "B 座 2F", "110㎡", "8", "球类", "乒乓台 ×2 · 台球桌 ×1"}
    };

    /** 每天 7 个两小时时段 */
    public static final String[] SLOTS = {
            "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"
    };

    /* ------------------------------------------------------------ 内存模型 */

    /** key = roomId|date|slot，value = empId */
    private static final Map<String, String> BOOKINGS = new LinkedHashMap<>();
    private static final List<String[]> FEED = new ArrayList<>();          // id, empId, tag, text, ts, likes
    private static final Map<String, String[]> DRAWS = new LinkedHashMap<>(); // date|empId -> prize, score, ts
    private static final List<String[]> ORDERS = new ArrayList<>();        // id, empId, total, items, ts, status, code
    private static int orderSeq = 0;
    private static int feedSeq = 100;

    private static boolean loaded = false;

    private SocialStore() {
    }

    /* ------------------------------------------------------------ 落盘 */

    private static File dbFile() {
        File dir = new File(System.getProperty("user.home"), ".officebuddy");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return new File(dir, "social.db");
    }

    private static String esc(String s) {
        if (s == null) {
            return "";
        }
        return s.replace("\\", "\\\\").replace("\t", " ").replace("\n", " ").replace("\r", " ");
    }

    private static void load() {
        if (loaded) {
            return;
        }
        loaded = true;
        seedFeed();
        File f = dbFile();
        if (!f.isFile()) {
            return;
        }
        try {
            for (String line : Files.readAllLines(f.toPath(), StandardCharsets.UTF_8)) {
                if (line.isEmpty()) {
                    continue;
                }
                String[] c = line.split("\t", -1);
                switch (c[0]) {
                    case "B":
                        if (c.length >= 6) {
                            BOOKINGS.put(c[1] + "|" + c[2] + "|" + c[3], c[4]);
                        }
                        break;
                    case "F":
                        if (c.length >= 7) {
                            FEED.add(new String[]{c[1], c[2], c[3], c[4], c[5], c[6]});
                            feedSeq = Math.max(feedSeq, parseInt(c[1].replace("F", "")) + 1);
                        }
                        break;
                    case "L":
                        if (c.length >= 5) {
                            DRAWS.put(c[1] + "|" + c[2], new String[]{c[3], c[4], c[5]});
                        }
                        break;
                    case "O":
                        if (c.length >= 8) {
                            ORDERS.add(new String[]{c[1], c[2], c[3], c[4], c[5], c[6], c[7]});
                            orderSeq = Math.max(orderSeq, parseInt(c[7]) + 1);
                        }
                        break;
                    default:
                        break;
                }
            }
        } catch (IOException e) {
            System.err.println("[办公小管家] 读取共享数据失败: " + e.getMessage());
        }
    }

    private static void save() {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : BOOKINGS.entrySet()) {
            String[] k = e.getKey().split("\\|");
            sb.append("B\t").append(k[0]).append('\t').append(k[1]).append('\t').append(k[2])
                    .append('\t').append(e.getValue()).append('\t').append(System.currentTimeMillis()).append('\n');
        }
        for (String[] f : FEED) {
            sb.append("F\t").append(f[0]).append('\t').append(f[1]).append('\t').append(f[2]).append('\t')
                    .append(esc(f[3])).append('\t').append(f[4]).append('\t').append(f[5]).append('\n');
        }
        for (Map.Entry<String, String[]> e : DRAWS.entrySet()) {
            String[] k = e.getKey().split("\\|");
            String[] v = e.getValue();
            sb.append("L\t").append(k[0]).append('\t').append(k[1]).append('\t')
                    .append(v[0]).append('\t').append(v[1]).append('\t').append(v[2]).append('\n');
        }
        for (String[] o : ORDERS) {
            sb.append("O\t").append(o[0]).append('\t').append(o[1]).append('\t').append(o[2]).append('\t')
                    .append(esc(o[3])).append('\t').append(o[4]).append('\t').append(o[5]).append('\t').append(o[6]).append('\n');
        }
        try {
            Path target = dbFile().toPath();
            Path tmp = target.resolveSibling("social.db.tmp");
            Files.write(tmp, sb.toString().getBytes(StandardCharsets.UTF_8));
            try {
                Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException atomicFail) {
                Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            System.err.println("[办公小管家] 保存共享数据失败: " + e.getMessage());
        }
    }

    /* ------------------------------------------------------------ 工具 */

    private static int parseInt(String s) {
        try {
            return Integer.parseInt(s.trim());
        } catch (Exception e) {
            return 0;
        }
    }

    private static String q(String s) {
        if (s == null) {
            return "\"\"";
        }
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"':
                    sb.append("\\\"");
                    break;
                case '\\':
                    sb.append("\\\\");
                    break;
                case '\n':
                    sb.append("\\n");
                    break;
                case '\r':
                    break;
                case '\t':
                    sb.append(" ");
                    break;
                default:
                    if (c < 0x20) {
                        sb.append(' ');
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.append('"').toString();
    }

    private static String nameOf(String empId) {
        String[] s = STAFF.get(empId);
        return s == null ? "同事" : s[0];
    }

    private static String deptOf(String empId) {
        String[] s = STAFF.get(empId);
        return s == null ? "" : s[1];
    }

    public static String today() {
        return LocalDate.now().format(D);
    }

    /* ------------------------------------------------------------ 花名册对外 */

    /**
     * 花名册快照，供其他模块复用（审批流找人、通讯录、数据看板）。
     * 每行：{工号, 姓名, 部门, 工位}
     */
    public static List<String[]> roster() {
        List<String[]> out = new ArrayList<>();
        for (Map.Entry<String, String[]> e : STAFF.entrySet()) {
            String[] v = e.getValue();
            out.add(new String[]{e.getKey(), v[0], v[1], v[2]});
        }
        return out;
    }

    public static boolean hasStaff(String id) {
        return id != null && STAFF.containsKey(id);
    }

    public static String nameOfId(String id) {
        return nameOf(id);
    }

    public static String deptOfId(String id) {
        return deptOf(id);
    }

    public static String seatOf(String id) {
        String[] s = STAFF.get(id);
        return s == null ? "" : s[2];
    }

    /** 岗位名称：按部门 + 工号确定性生成，保证同一个人每次看到的都一样 */
    public static String titleOf(String id) {
        String[] s = STAFF.get(id);
        if (s == null) {
            return "";
        }
        // 演示账号的岗位固定，与首页问候、个人中心、偏好设置显示的一致
        if (ME.equals(id)) {
            return "高级前端工程师";
        }
        String dept = s[1];
        // 与前端 bzHash 同为 FNV-1a 32 位，保证电脑版与手机版算出同一个岗位
        long n = fnv(id);
        switch (dept) {
            case "研发中心":
                return new String[]{"高级前端工程师", "后端工程师", "架构师", "测试工程师", "算法工程师"}[(int) (n % 5)];
            case "产品设计部":
                return new String[]{"产品经理", "交互设计师", "视觉设计师"}[(int) (n % 3)];
            case "销售中心":
                return new String[]{"销售经理", "大客户经理", "商务拓展"}[(int) (n % 3)];
            case "市场部":
                return new String[]{"市场策划", "品牌经理", "内容运营"}[(int) (n % 3)];
            case "行政人事部":
                return new String[]{"行政主管", "HRBP", "招聘专员"}[(int) (n % 3)];
            case "财务部":
                return new String[]{"财务主管", "会计", "成本分析师"}[(int) (n % 3)];
            case "法务部":
                return new String[]{"法务专员", "合规经理"}[(int) (n % 2)];
            case "客户成功部":
                return new String[]{"客户成功经理", "实施顾问"}[(int) (n % 2)];
            case "供应链中心":
                return new String[]{"采购经理", "供应商管理"}[(int) (n % 2)];
            case "质量部":
                return new String[]{"质量工程师", "质检主管"}[(int) (n % 2)];
            case "机器人实验室":
                return new String[]{"机器人算法工程师", "具身智能研究员", "硬件工程师"}[(int) (n % 3)];
            default:
                return "工程师";
        }
    }

    /**
     * FNV-1a 32 位哈希。
     * 取模前先按无符号数处理，结果与前端 bizdata.js 的 bzHash + Math.abs 完全一致，
     * 这样同一名同事在电脑版和手机版看到的岗位不会打架。
     */
    private static long fnv(String s) {
        int h = 0x811C9DC5;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x01000193;
        }
        return h & 0xFFFFFFFFL;
    }

    /** 部门负责人：同部门里工号最小的人（演示用确定性规则，正式环境取组织架构表） */
    public static String leadOf(String dept) {
        String best = null;
        for (Map.Entry<String, String[]> e : STAFF.entrySet()) {
            if (!e.getValue()[1].equals(dept)) {
                continue;
            }
            if (best == null || e.getKey().compareTo(best) < 0) {
                best = e.getKey();
            }
        }
        return best == null ? ME : best;
    }

    /** 当前演示账号的中文名（肖正宏） */
    public static String meName() {
        return nameOf(ME);
    }

    /* ------------------------------------------------------------ 种子预约 */

    /**
     * 演示阶段还没有其他员工登录，用日期 + 房间 + 时段的哈希确定性地"造"出
     * 其他同事的预约：同一天任何客户端看到的结果完全一致，跨天自动换一批。
     * 真实预约（BOOKINGS）优先级更高，会覆盖种子结果。
     */
    private static String[] seededBooking(String roomId, String date, String slot) {
        int h = Math.abs((roomId + "|" + date + "|" + slot).hashCode());
        // 约 38% 的时段被占用，且 18:00 / 20:00 晚高峰更容易满
        int threshold = (slot.startsWith("18") || slot.startsWith("20")) ? 52 : 38;
        if (h % 100 >= threshold) {
            return null;
        }
        // 从花名册里挑一个不是自己的同事
        List<String> ids = new ArrayList<>(STAFF.keySet());
        Collections.sort(ids);
        String emp = ids.get(h % ids.size());
        if (ME.equals(emp)) {
            emp = ids.get((h + 7) % ids.size());
        }
        return new String[]{emp, nameOf(emp), deptOf(emp)};
    }

    /* ------------------------------------------------------------ 会话 */

    /** GET /api/session —— 当前登录员工 + 在线人数（演示用伪在线数） */
    public static String session(String emp) {
        synchronized (LOCK) {
            load();
            String id = STAFF.containsKey(emp) ? emp : ME;
            String[] s = STAFF.get(id);
            // 在线人数：工作时间 30~45 人，其余时段少一些，随分钟轻微浮动
            int hour = java.time.LocalTime.now().getHour();
            int base = (hour >= 9 && hour <= 19) ? 34 : 12;
            int online = Math.min(STAFF.size(), base + (int) (System.currentTimeMillis() / 60000 % 9));
            return "{\"ok\":true,\"emp\":{\"id\":" + q(id) + ",\"name\":" + q(s[0])
                    + ",\"dept\":" + q(s[1]) + ",\"seat\":" + q(s[2]) + "},"
                    + "\"roster\":" + STAFF.size() + ",\"online\":" + online + ","
                    + "\"serverTime\":" + q(java.time.LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))) + "}";
        }
    }

    /* ------------------------------------------------------------ 健身房 */

    /**
     * GET /api/gym/rooms?date=&emp=
     * 返回所有房间 + 每个时段的占用情况（谁约的、是不是自己）。
     */
    public static String gymRooms(String date, String emp) {
        synchronized (LOCK) {
            load();
            String d = (date == null || date.isEmpty()) ? today() : date;
            String me = STAFF.containsKey(emp) ? emp : ME;

            StringBuilder sb = new StringBuilder();
            sb.append("{\"ok\":true,\"date\":").append(q(d)).append(",\"me\":").append(q(me));
            sb.append(",\"slots\":[");
            for (int i = 0; i < SLOTS.length; i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(q(SLOTS[i]));
            }
            sb.append("],\"rooms\":[");

            for (int r = 0; r < ROOMS.length; r++) {
                String[] room = ROOMS[r];
                if (r > 0) {
                    sb.append(',');
                }
                sb.append("{\"id\":").append(q(room[0]))
                        .append(",\"name\":").append(q(room[1]))
                        .append(",\"floor\":").append(q(room[2]))
                        .append(",\"area\":").append(q(room[3]))
                        .append(",\"cap\":").append(room[4])
                        .append(",\"type\":").append(q(room[5]))
                        .append(",\"gear\":").append(q(room[6]))
                        .append(",\"slots\":[");

                int free = 0;
                int mineCount = 0;
                for (int s = 0; s < SLOTS.length; s++) {
                    String slot = SLOTS[s];
                    String key = room[0] + "|" + d + "|" + slot;
                    String bookedBy = BOOKINGS.get(key);
                    String byName = null;
                    String byDept = null;
                    boolean mine = false;
                    if (bookedBy != null) {
                        byName = nameOf(bookedBy);
                        byDept = deptOf(bookedBy);
                        mine = bookedBy.equals(me);
                    } else {
                        String[] seed = seededBooking(room[0], d, slot);
                        if (seed != null) {
                            byName = seed[1];
                            byDept = seed[2];
                            mine = seed[0].equals(me);
                        }
                    }
                    if (s > 0) {
                        sb.append(',');
                    }
                    if (byName == null) {
                        free++;
                        sb.append("{\"t\":").append(q(slot)).append(",\"state\":\"free\"}");
                    } else {
                        if (mine) {
                            mineCount++;
                        }
                        sb.append("{\"t\":").append(q(slot)).append(",\"state\":\"taken\",\"by\":").append(q(byName))
                                .append(",\"dept\":").append(q(byDept)).append(",\"mine\":").append(mine).append('}');
                    }
                }
                sb.append("],\"freeCount\":").append(free).append(",\"mineCount\":").append(mineCount).append('}');
            }
            sb.append("]}");
            return sb.toString();
        }
    }

    /**
     * POST /api/gym/book?room=&date=&slot=&emp=
     * 成功：{"ok":true,...}；冲突：{"ok":false,"code":"TAKEN","msg":"该时段已被 XX 预约"}
     */
    public static String gymBook(String roomId, String date, String slot, String emp) {
        synchronized (LOCK) {
            load();
            String d = (date == null || date.isEmpty()) ? today() : date;
            String me = STAFF.containsKey(emp) ? emp : ME;
            if (!isRoom(roomId) || !isSlot(slot)) {
                return "{\"ok\":false,\"code\":\"BAD_PARAM\",\"msg\":\"房间或时段不存在\"}";
            }
            String key = roomId + "|" + d + "|" + slot;
            String bookedBy = BOOKINGS.get(key);
            String holder = bookedBy;
            String holderName;
            if (holder != null) {
                holderName = nameOf(holder);
            } else {
                String[] seed = seededBooking(roomId, d, slot);
                holder = seed == null ? null : seed[0];
                holderName = seed == null ? null : seed[1];
            }
            if (holder != null) {
                if (holder.equals(me)) {
                    return "{\"ok\":false,\"code\":\"MINE\",\"msg\":\"这个时段你已经约过了\"}";
                }
                return "{\"ok\":false,\"code\":\"TAKEN\",\"msg\":\"房间已预约 · 该时段已被 " + holderName + " 预约\"}";
            }
            // 同一员工同一天可以有多个预约（不同房/不同时段），这里只拦"同一时段重复约"
            BOOKINGS.put(key, me);
            save();
            return "{\"ok\":true,\"room\":" + q(roomId) + ",\"date\":" + q(d) + ",\"slot\":" + q(slot)
                    + ",\"by\":" + q(nameOf(me)) + ",\"msg\":\"预约成功\"}";
        }
    }

    /** POST /api/gym/cancel?room=&date=&slot=&emp= */
    public static String gymCancel(String roomId, String date, String slot, String emp) {
        synchronized (LOCK) {
            load();
            String d = (date == null || date.isEmpty()) ? today() : date;
            String me = STAFF.containsKey(emp) ? emp : ME;
            String key = roomId + "|" + d + "|" + slot;
            String holder = BOOKINGS.get(key);
            if (holder == null || !holder.equals(me)) {
                // 种子预约不是真实记录，不能取消
                return "{\"ok\":false,\"code\":\"NOT_MINE\",\"msg\":\"这条不是你的预约\"}";
            }
            BOOKINGS.remove(key);
            save();
            return "{\"ok\":true,\"msg\":\"已取消预约\"}";
        }
    }

    private static boolean isRoom(String id) {
        for (String[] r : ROOMS) {
            if (r[0].equals(id)) {
                return true;
            }
        }
        return false;
    }

    private static boolean isSlot(String s) {
        for (String x : SLOTS) {
            if (x.equals(s)) {
                return true;
            }
        }
        return false;
    }

    /* ------------------------------------------------------------ 园区动态 */

    private static void seedFeed() {
        if (!FEED.isEmpty()) {
            return;
        }
        long now = System.currentTimeMillis();
        FEED.add(new String[]{"F101", "E0112", "健身", "3F 力量训练间的深蹲架今天做了保养，卡扣很顺，放心用。", String.valueOf(now - 1000 * 60 * 42), "6"});
        FEED.add(new String[]{"F102", "E0107", "食堂", "今天的糖醋里脊偏甜，建议点微辣那款。", String.valueOf(now - 1000 * 60 * 96), "3"});
        FEED.add(new String[]{"F103", "E0131", "提醒", "B 座 2F 乒乓间周五晚有部门赛，18:00 后不接受预约。", String.valueOf(now - 1000 * 60 * 180), "9"});
        FEED.add(new String[]{"F104", "E0124", "失物", "有谁在 3F 更衣室捡到一副黑色耳机？联系我，谢谢。", String.valueOf(now - 1000 * 60 * 260), "2"});
        FEED.add(new String[]{"F105", "E0119", "建议", "希望食堂多加几个轻食窗口，中午排队有点久。", String.valueOf(now - 1000 * 60 * 320), "12"});
    }

    /** GET /api/feed?limit= */
    public static String feed(String limit) {
        synchronized (LOCK) {
            load();
            int n = parseInt(limit);
            if (n <= 0) {
                n = 30;
            }
            StringBuilder sb = new StringBuilder("{\"ok\":true,\"items\":[");
            List<String[]> list = new ArrayList<>(FEED);
            Collections.reverse(list); // 最新的在前
            for (int i = 0; i < Math.min(n, list.size()); i++) {
                String[] f = list.get(i);
                // 匿名发布：库里记成 "ANON:工号"（管理员可追溯），对外只露"匿名同事"
                boolean anon = f[1].startsWith("ANON");
                if (i > 0) {
                    sb.append(',');
                }
                sb.append("{\"id\":").append(q(f[0]))
                        .append(",\"emp\":").append(q(anon ? "ANON" : f[1]))
                        .append(",\"name\":").append(q(anon ? "匿名同事" : nameOf(f[1])))
                        .append(",\"dept\":").append(q(anon ? "园区动态" : deptOf(f[1])))
                        .append(",\"anon\":").append(anon)
                        .append(",\"tag\":").append(q(f[2]))
                        .append(",\"text\":").append(q(f[3]))
                        .append(",\"ts\":").append(f[4])
                        .append(",\"likes\":").append(f[5]).append('}');
            }
            sb.append("],\"total\":").append(FEED.size()).append('}');
            return sb.toString();
        }
    }

    /**
     * POST /api/feed?emp=&tag=&text=&anon= —— 发布后所有员工可见
     * anon=1 时库里只存 ANON，前端展示"匿名同事"；管理员侧仍可按工号追溯（合规需要）。
     */
    public static String addFeed(String emp, String tag, String text, String anon) {
        synchronized (LOCK) {
            load();
            String me = STAFF.containsKey(emp) ? emp : ME;
            if (text == null || text.trim().isEmpty()) {
                return "{\"ok\":false,\"msg\":\"内容不能为空\"}";
            }
            if (text.length() > 200) {
                text = text.substring(0, 200);
            }
            boolean anonymous = "1".equals(anon) || "true".equalsIgnoreCase(anon);
            String id = "F" + (feedSeq++);
            FEED.add(new String[]{id, anonymous ? "ANON:" + me : me,
                    tag == null || tag.isEmpty() ? "闲聊" : tag, text.trim(),
                    String.valueOf(System.currentTimeMillis()), "0"});
            save();
            return "{\"ok\":true,\"id\":" + q(id) + ",\"msg\":\"" + (anonymous ? "已匿名发布" : "已发布，全公司可见") + "\"}";
        }
    }

    /** POST /api/feed/like?id= */
    public static String likeFeed(String id) {
        synchronized (LOCK) {
            load();
            for (String[] f : FEED) {
                if (f[0].equals(id)) {
                    f[5] = String.valueOf(parseInt(f[5]) + 1);
                    save();
                    return "{\"ok\":true,\"likes\":" + f[5] + "}";
                }
            }
            return "{\"ok\":false,\"msg\":\"动态不存在\"}";
        }
    }

    /* ------------------------------------------------------------ 食堂 */

    /**
     * GET /api/food/menu?date=
     * 只返回"今天用哪一批菜"的规则参数，具体菜品由前端按同一算法取，
     * 这样全公司同一天拿到的菜单完全一致，服务端也不用维护整份菜谱。
     * 若将来运营想人工指定菜单，在 social.db 里加一行 M 记录覆盖 seed 即可。
     */
    public static String foodMenu(String date) {
        synchronized (LOCK) {
            load();
            String d = (date == null || date.isEmpty()) ? today() : date;
            int seed = Math.abs(d.hashCode());
            return "{\"ok\":true,\"date\":" + q(d) + ",\"seed\":" + seed
                    + ",\"rule\":\"按日期种子轮换全量菜库，同日全公司一致，次日自动换一批\""
                    + ",\"rotateAt\":\"每日 00:00\"}";
        }
    }

    /** POST /api/food/order?emp=&total=&items= → 返回取餐号与队列位置 */
    public static String foodOrder(String emp, String total, String items) {
        synchronized (LOCK) {
            load();
            String me = STAFF.containsKey(emp) ? emp : ME;
            orderSeq++;
            String code = String.valueOf(100 + (orderSeq % 900));
            String id = "FO" + System.currentTimeMillis();
            String ts = java.time.LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"));
            ORDERS.add(new String[]{id, me, total == null ? "0" : total, items == null ? "" : items, ts, "备餐中", code});
            save();
            int ahead = Math.min(6, 1 + (orderSeq % 5));
            return "{\"ok\":true,\"order\":{\"id\":" + q(id) + ",\"code\":" + q(code)
                    + ",\"status\":\"备餐中\",\"queue\":" + ahead + ",\"eta\":\"" + (12 + ahead * 2) + " 分钟\"}}";
        }
    }

    /** GET /api/food/orders?emp= */
    public static String foodOrders(String emp) {
        synchronized (LOCK) {
            load();
            String me = STAFF.containsKey(emp) ? emp : ME;
            StringBuilder sb = new StringBuilder("{\"ok\":true,\"items\":[");
            boolean first = true;
            for (int i = ORDERS.size() - 1; i >= 0; i--) {
                String[] o = ORDERS.get(i);
                if (!o[1].equals(me)) {
                    continue;
                }
                if (!first) {
                    sb.append(',');
                }
                first = false;
                sb.append("{\"id\":").append(q(o[0])).append(",\"total\":").append(q(o[2]))
                        .append(",\"items\":").append(q(o[3])).append(",\"time\":").append(q(o[4]))
                        .append(",\"status\":").append(q(o[5])).append(",\"code\":").append(q(o[6])).append('}');
            }
            sb.append("],\"queue\":").append(1 + (orderSeq % 6)).append('}');
            return sb.toString();
        }
    }

    /* ------------------------------------------------------------ 抽奖 */

    /** GET /api/lottery/state?emp=&date= —— 今天还能不能抽 */
    public static String lotteryState(String emp, String date) {
        synchronized (LOCK) {
            load();
            String me = STAFF.containsKey(emp) ? emp : ME;
            String d = (date == null || date.isEmpty()) ? today() : date;
            String[] rec = DRAWS.get(d + "|" + me);
            if (rec == null) {
                return "{\"ok\":true,\"date\":" + q(d) + ",\"drawn\":false,\"left\":1,\"msg\":\"今日还可抽 1 次\"}";
            }
            return "{\"ok\":true,\"date\":" + q(d) + ",\"drawn\":true,\"left\":0,"
                    + "\"prize\":" + q(rec[0]) + ",\"score\":" + q(rec[1]) + ",\"at\":" + q(rec[2])
                    + ",\"msg\":\"今日已抽过，明日 00:00 重置\"}";
        }
    }

    /**
     * POST /api/lottery/draw?emp=&date=&prize=&score=
     * 服务端强校验"每人每天一次"，换设备/清缓存都绕不过去。
     */
    public static String lotteryDraw(String emp, String date, String prize, String score) {
        synchronized (LOCK) {
            load();
            String me = STAFF.containsKey(emp) ? emp : ME;
            String d = (date == null || date.isEmpty()) ? today() : date;
            String key = d + "|" + me;
            String[] old = DRAWS.get(key);
            if (old != null) {
                return "{\"ok\":false,\"code\":\"LIMIT\",\"msg\":\"今日已抽过（" + old[0] + "），明日再来\"}";
            }
            String ts = java.time.LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"));
            DRAWS.put(key, new String[]{prize == null ? "积分" : prize, score == null ? "0" : score, ts});
            save();
            return "{\"ok\":true,\"date\":" + q(d) + ",\"prize\":" + q(prize) + ",\"score\":" + score
                    + ",\"at\":" + q(ts) + ",\"left\":0}";
        }
    }

    /** 今日已抽奖人数（用于抽奖页展示"今天已有 N 位同事抽过"） */
    public static String lotteryToday(String date) {
        synchronized (LOCK) {
            load();
            String d = (date == null || date.isEmpty()) ? today() : date;
            int n = 0;
            for (String k : DRAWS.keySet()) {
                if (k.startsWith(d + "|")) {
                    n++;
                }
            }
            return "{\"ok\":true,\"date\":" + q(d) + ",\"count\":" + n + "}";
        }
    }

    /* ------------------------------------------------------------ 自检 */

    public static void main(String[] args) {
        System.out.println(session(ME));
        System.out.println(gymRooms(today(), ME).substring(0, 200) + " …");
        System.out.println(gymBook("GYM-03", today(), "14:00", ME));
        System.out.println(gymBook("GYM-03", today(), "14:00", "E0101"));
        System.out.println(lotteryDraw(ME, today(), "8 积分", "8"));
        System.out.println(lotteryDraw(ME, today(), "8 积分", "8"));
        System.out.println(addFeed(ME, "健身", "测试一条动态", ""));
        System.out.println(feed("3"));
    }
}
