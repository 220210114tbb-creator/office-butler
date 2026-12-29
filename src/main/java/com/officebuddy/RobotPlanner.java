package com.officebuddy;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 机器人调度“大脑”（V1 为纯算法模拟）。
 *
 * 为什么放在 Java 端：后续接入宇树真实设备时，只需把这一个类换成
 * HTTP / WebSocket / ROS2 桥接实现，前端页面完全不用改。
 *
 * 预留的真实对接方式（V2）：
 *   POST http://<robot-ip>:8080/api/v1/task       下发任务
 *   ws://<robot-ip>:9000/telemetry                 订阅位姿/电量
 *   Unitree Go2: /cmd_vel (ROS2), /sport_mode_cmd
 */
public final class RobotPlanner {

    private RobotPlanner() {
    }

    /** 任务类型 → 中文名 + 预估单据类型 */
    private static final Map<String, String> TYPES = new LinkedHashMap<>();

    static {
        TYPES.put("meal", "送餐到工位");
        TYPES.put("express", "快递代拿");
        TYPES.put("doc", "文件递送");
        TYPES.put("patrol", "园区巡检");
        TYPES.put("guide", "访客引导");
        TYPES.put("show", "表演合影");
    }

    /** 各机型的巡航速度（米/秒）与电量消耗系数 */
    private static double speedOf(String robot) {
        if (robot == null) {
            return 0.8;
        }
        switch (robot) {
            case "G1":
                return 0.6;
            case "T1":
                return 1.1;
            default:
                return 0.9; // Go2
        }
    }

    /**
     * 生成任务计划。
     *
     * @return JSON 字符串
     */
    public static String plan(String type, String from, String to, String robot, int floorTo) {
        String taskType = TYPES.getOrDefault(type, "送餐到工位");
        String robotName = robot == null || robot.isEmpty() ? "Go2-01" : robot;
        String fromName = emptyTo(from, "食堂出餐口");
        String toName = emptyTo(to, "A 座 12F 工位区");

        int seed = Math.abs((fromName + toName).hashCode());
        // 距离 60~210 米，按终点楼层加成
        int distance = 60 + seed % 120 + Math.max(0, floorTo) * 4;
        double speed = speedOf(robotName.startsWith("G1") ? "G1" : robotName.startsWith("T1") ? "T1" : "Go2");
        int eta = (int) Math.round(distance / speed) + 25;
        int cost = 3 + distance / 18;

        StringBuilder sb = new StringBuilder(512);
        sb.append('{');
        sb.append("\"taskId\":\"").append("RB").append(System.currentTimeMillis() % 100000).append('"');
        sb.append(",\"type\":\"").append(esc(type)).append('"');
        sb.append(",\"typeName\":\"").append(esc(taskType)).append('"');
        sb.append(",\"robot\":\"").append(esc(robotName)).append('"');
        sb.append(",\"from\":\"").append(esc(fromName)).append('"');
        sb.append(",\"to\":\"").append(esc(toName)).append('"');
        sb.append(",\"distance\":").append(distance);
        sb.append(",\"eta\":").append(eta);
        sb.append(",\"batteryCost\":").append(cost);
        sb.append(",\"speed\":").append(String.format(java.util.Locale.US, "%.1f", speed));
        sb.append(",\"steps\":[");
        String[] steps = {
                "任务已下发至 " + robotName,
                "路径规划：" + fromName + " → 1F 大堂 → 2 号电梯",
                floorTo > 1 ? "机器人正在乘坐电梯上行至 " + floorTo + "F" : "机器人已通过闸机，前往目的地",
                "已抵达 " + toName + "，发送取件提醒",
                "等待取件人确认，任务完成"
        };
        for (int i = 0; i < steps.length; i++) {
            if (i > 0) {
                sb.append(',');
            }
            sb.append("{\"text\":\"").append(esc(steps[i])).append("\",\"at\":").append(i * (eta / 5)).append('}');
        }
        sb.append("]}");
        return sb.toString();
    }

    private static String emptyTo(String v, String def) {
        return v == null || v.trim().isEmpty() ? def : v.trim();
    }

    private static String esc(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ");
    }
}
