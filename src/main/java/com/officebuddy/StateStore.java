package com.officebuddy;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/**
 * 极简状态仓库：把前端整份业务状态（JSON 文本）落盘到用户目录，
 * 关掉软件再打开数据仍在；换一台电脑把 state.json 拷过去即可迁移。
 *
 * 位置：%USERPROFILE%\.officebuddy\state.json
 */
public final class StateStore {

    private static final Object LOCK = new Object();
    private static String cache = null;

    private StateStore() {
    }

    public static File file() {
        File dir = new File(System.getProperty("user.home"), ".officebuddy");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return new File(dir, "state.json");
    }

    /** 读取整份状态；不存在时返回 "{}" */
    public static String read() {
        synchronized (LOCK) {
            if (cache != null) {
                return cache;
            }
            File f = file();
            if (!f.isFile()) {
                cache = "{}";
                return cache;
            }
            try {
                cache = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
            } catch (IOException e) {
                System.err.println("[办公小管家] 读取状态失败: " + e.getMessage());
                cache = "{}";
            }
            return cache;
        }
    }

    /** 覆盖写入（先写临时文件再原子替换，避免写一半断电导致文件损坏） */
    public static boolean write(String json) {
        if (json == null || json.length() < 2) {
            return false;
        }
        synchronized (LOCK) {
            try {
                Path target = file().toPath();
                Path tmp = target.resolveSibling("state.json.tmp");
                Files.write(tmp, json.getBytes(StandardCharsets.UTF_8));
                try {
                    Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (IOException atomicFail) {
                    Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING);
                }
                cache = json;
                return true;
            } catch (IOException e) {
                System.err.println("[办公小管家] 保存状态失败: " + e.getMessage());
                return false;
            }
        }
    }
}
