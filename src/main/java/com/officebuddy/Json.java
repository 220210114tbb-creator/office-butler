package com.officebuddy;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * ============================================================================
 * 极简 JSON 工具（零依赖）
 * ============================================================================
 * 项目坚持"不引第三方库"，但新增的业务模块（审批流、公告、工单、看板）
 * 数据结构是嵌套的 —— 手拼字符串太容易漏逗号、转义出错。
 * 所以这里写一个够用的小工具：
 *
 *   Json.write(obj)  把 Map / List / String / Number / Boolean / null 序列化
 *   Json.parse(str)  反序列化成 Map / List / String / Double / Boolean / null
 *   Json.map(k1,v1,k2,v2...)  链式建对象，写起来接近 JS 字面量
 *   Json.arr(...)    建数组
 *
 * 落盘就是"一行一个 JSON 对象"，读回来直接还原成 Map，改字段不用改表结构。
 * ============================================================================
 */
public final class Json {

    private Json() {
    }

    /* ------------------------------------------------------------ 构造辅助 */

    /** 建一个有序对象：map("ok", true, "items", list) */
    public static Map<String, Object> map(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < kv.length; i += 2) {
            m.put(String.valueOf(kv[i]), kv[i + 1]);
        }
        return m;
    }

    /** 建一个数组 */
    public static List<Object> arr(Object... items) {
        List<Object> l = new ArrayList<>();
        for (Object o : items) {
            l.add(o);
        }
        return l;
    }

    /* ------------------------------------------------------------ 取值辅助 */

    public static String s(Map<String, Object> m, String k) {
        Object v = m == null ? null : m.get(k);
        return v == null ? "" : String.valueOf(v);
    }

    public static String s(Map<String, Object> m, String k, String def) {
        String v = s(m, k);
        return v.isEmpty() ? def : v;
    }

    public static int i(Map<String, Object> m, String k) {
        return (int) l(m, k);
    }

    public static int i(Map<String, Object> m, String k, int def) {
        Object v = m == null ? null : m.get(k);
        return v == null ? def : (int) toLong(v);
    }

    public static long l(Map<String, Object> m, String k) {
        return l(m, k, 0);
    }

    public static long l(Map<String, Object> m, String k, long def) {
        Object v = m == null ? null : m.get(k);
        return v == null ? def : toLong(v);
    }

    public static boolean b(Map<String, Object> m, String k) {
        Object v = m == null ? null : m.get(k);
        if (v instanceof Boolean) {
            return (Boolean) v;
        }
        return v != null && ("1".equals(String.valueOf(v)) || "true".equalsIgnoreCase(String.valueOf(v)));
    }

    @SuppressWarnings("unchecked")
    public static List<Object> a(Map<String, Object> m, String k) {
        Object v = m == null ? null : m.get(k);
        if (v instanceof List) {
            return (List<Object>) v;
        }
        return new ArrayList<>();
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> o(Map<String, Object> m, String k) {
        Object v = m == null ? null : m.get(k);
        if (v instanceof Map) {
            return (Map<String, Object>) v;
        }
        return new LinkedHashMap<>();
    }

    private static long toLong(Object v) {
        if (v instanceof Number) {
            return ((Number) v).longValue();
        }
        try {
            return Long.parseLong(String.valueOf(v).trim());
        } catch (Exception e) {
            return 0;
        }
    }

    /* ------------------------------------------------------------ 序列化 */

    public static String write(Object o) {
        StringBuilder b = new StringBuilder();
        writeTo(b, o);
        return b.toString();
    }

    @SuppressWarnings("unchecked")
    private static void writeTo(StringBuilder b, Object o) {
        if (o == null) {
            b.append("null");
        } else if (o instanceof String) {
            quote(b, (String) o);
        } else if (o instanceof Boolean) {
            b.append(o);
        } else if (o instanceof Number) {
            double d = ((Number) o).doubleValue();
            if (d == Math.rint(d) && !Double.isInfinite(d) && Math.abs(d) < 1e15) {
                b.append(((Number) o).longValue());
            } else {
                b.append(o);
            }
        } else if (o instanceof Map) {
            b.append('{');
            boolean first = true;
            for (Map.Entry<String, Object> e : ((Map<String, Object>) o).entrySet()) {
                if (!first) {
                    b.append(',');
                }
                first = false;
                quote(b, e.getKey());
                b.append(':');
                writeTo(b, e.getValue());
            }
            b.append('}');
        } else if (o instanceof Iterable) {
            b.append('[');
            boolean first = true;
            for (Object x : (Iterable<Object>) o) {
                if (!first) {
                    b.append(',');
                }
                first = false;
                writeTo(b, x);
            }
            b.append(']');
        } else {
            quote(b, String.valueOf(o));
        }
    }

    private static void quote(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"':
                    b.append("\\\"");
                    break;
                case '\\':
                    b.append("\\\\");
                    break;
                case '\n':
                    b.append("\\n");
                    break;
                case '\r':
                    b.append("\\r");
                    break;
                case '\t':
                    b.append("\\t");
                    break;
                default:
                    if (c < 0x20) {
                        b.append(String.format("\\u%04x", (int) c));
                    } else {
                        b.append(c);
                    }
            }
        }
        b.append('"');
    }

    /* ------------------------------------------------------------ 反序列化 */

    public static Object parse(String s) {
        if (s == null || s.isEmpty()) {
            return null;
        }
        P p = new P(s);
        p.ws();
        return p.value();
    }

    private static final class P {
        private final String s;
        private int i;

        P(String s) {
            this.s = s;
        }

        void ws() {
            while (i < s.length() && Character.isWhitespace(s.charAt(i))) {
                i++;
            }
        }

        Object value() {
            ws();
            if (i >= s.length()) {
                return null;
            }
            char c = s.charAt(i);
            if (c == '{') {
                return obj();
            }
            if (c == '[') {
                return array();
            }
            if (c == '"') {
                return str();
            }
            if (s.startsWith("true", i)) {
                i += 4;
                return Boolean.TRUE;
            }
            if (s.startsWith("false", i)) {
                i += 5;
                return Boolean.FALSE;
            }
            if (s.startsWith("null", i)) {
                i += 4;
                return null;
            }
            return num();
        }

        Map<String, Object> obj() {
            Map<String, Object> m = new LinkedHashMap<>();
            i++; // {
            ws();
            if (i < s.length() && s.charAt(i) == '}') {
                i++;
                return m;
            }
            while (i < s.length()) {
                ws();
                String k = str();
                ws();
                if (i < s.length() && s.charAt(i) == ':') {
                    i++;
                }
                Object v = value();
                m.put(k, v);
                ws();
                if (i < s.length() && s.charAt(i) == ',') {
                    i++;
                    continue;
                }
                if (i < s.length() && s.charAt(i) == '}') {
                    i++;
                }
                break;
            }
            return m;
        }

        List<Object> array() {
            List<Object> l = new ArrayList<>();
            i++; // [
            ws();
            if (i < s.length() && s.charAt(i) == ']') {
                i++;
                return l;
            }
            while (i < s.length()) {
                l.add(value());
                ws();
                if (i < s.length() && s.charAt(i) == ',') {
                    i++;
                    continue;
                }
                if (i < s.length() && s.charAt(i) == ']') {
                    i++;
                }
                break;
            }
            return l;
        }

        String str() {
            StringBuilder b = new StringBuilder();
            if (i < s.length() && s.charAt(i) == '"') {
                i++;
            }
            while (i < s.length()) {
                char c = s.charAt(i++);
                if (c == '"') {
                    break;
                }
                if (c == '\\' && i < s.length()) {
                    char e = s.charAt(i++);
                    switch (e) {
                        case 'n':
                            b.append('\n');
                            break;
                        case 'r':
                            b.append('\r');
                            break;
                        case 't':
                            b.append('\t');
                            break;
                        case 'b':
                            b.append('\b');
                            break;
                        case 'f':
                            b.append('\f');
                            break;
                        case 'u':
                            if (i + 4 <= s.length()) {
                                try {
                                    b.append((char) Integer.parseInt(s.substring(i, i + 4), 16));
                                } catch (Exception ignored) {
                                }
                                i += 4;
                            }
                            break;
                        default:
                            b.append(e);
                    }
                } else {
                    b.append(c);
                }
            }
            return b.toString();
        }

        Double num() {
            int st = i;
            while (i < s.length()) {
                char c = s.charAt(i);
                if (c == '-' || c == '+' || c == '.' || (c >= '0' && c <= '9') || c == 'e' || c == 'E') {
                    i++;
                } else {
                    break;
                }
            }
            try {
                return Double.valueOf(s.substring(st, i));
            } catch (Exception e) {
                return 0d;
            }
        }
    }
}
