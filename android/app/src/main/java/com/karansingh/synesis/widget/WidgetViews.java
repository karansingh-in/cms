package com.karansingh.synesis.widget;

import com.karansingh.synesis.R;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;
import android.app.PendingIntent;
import android.content.Intent;
import com.karansingh.synesis.MainActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;

/** Reads the small payload the web app writes, and draws both widgets from it.
 *  No network, no Firestore client: the widget only ever touches local storage. */
public final class WidgetViews {
    private static final String FILE = "synesis-widget.json";

    public static void write(Context context, String json) {
        try {
            File file = new File(context.getFilesDir(), FILE);
            java.io.FileWriter out = new java.io.FileWriter(file, false);
            out.write(json);
            out.close();
        } catch (Exception ignored) {}
        refresh(context);
    }

    public static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        manager.updateAppWidget(new ComponentName(context, DueWidgetProvider.class), due(context));
        manager.updateAppWidget(new ComponentName(context, CourseWidgetProvider.class), course(context));
    }

    private static JSONObject payload(Context context) {
        try {
            File file = new File(context.getFilesDir(), FILE);
            BufferedReader in = new BufferedReader(new FileReader(file));
            StringBuilder body = new StringBuilder();
            String line;
            while ((line = in.readLine()) != null) body.append(line);
            in.close();
            return new JSONObject(body.toString());
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public static RemoteViews due(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_due);
        views.setOnClickPendingIntent(R.id.root, open(context));
        try {
            JSONArray rows = payload(context).optJSONArray("due");
            int count = rows == null ? 0 : Math.min(rows.length(), 4);
            for (int i = 0; i < 4; i++) {
                int id = new int[]{R.id.due1, R.id.due2, R.id.due3, R.id.due4}[i];
                if (i >= count) {
                    views.setViewVisibility(id, android.view.View.GONE);
                    continue;
                }
                views.setViewVisibility(id, android.view.View.VISIBLE);
                JSONObject row = rows.getJSONObject(i);
                String when = relative(row.optString("day", ""));
                views.setTextViewText(id, row.optString("title", "") + "  ·  " + when);
            }
        } catch (Exception ignored) {
            views.setTextViewText(R.id.due1, "Open Synesis to refresh");
        }
        return views;
    }

    public static RemoteViews course(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_course);
        views.setOnClickPendingIntent(R.id.root, open(context));
        try {
            JSONObject course = payload(context).optJSONObject("course");
            if (course == null) {
                views.setTextViewText(R.id.courseName, "No active course");
                views.setTextViewText(R.id.courseMeta, "Add one in Study");
                views.setTextViewText(R.id.courseCount, "");
            } else {
                views.setTextViewText(R.id.courseName, course.optString("title", ""));
                views.setTextViewText(R.id.courseMeta, course.optString("code", ""));
                views.setTextViewText(R.id.courseCount, course.optInt("done", 0) + "/" + course.optInt("units", 0));
            }
        } catch (Exception ignored) {
            views.setTextViewText(R.id.courseName, "Open Synesis to refresh");
        }
        return views;
    }

    private static PendingIntent open(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        return PendingIntent.getActivity(context, 0, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Same 01:30 boundary as lib/day.ts: before that, "today" is yesterday. */
    private static String relative(String day) {
        if (day == null || day.length() < 10) return "";
        java.util.Calendar now = java.util.Calendar.getInstance();
        if (now.get(java.util.Calendar.HOUR_OF_DAY) < 1
                || (now.get(java.util.Calendar.HOUR_OF_DAY) == 1 && now.get(java.util.Calendar.MINUTE) < 30)) {
            now.add(java.util.Calendar.DATE, -1);
        }
        long today = midnight(now.get(java.util.Calendar.YEAR), now.get(java.util.Calendar.MONTH) + 1,
                now.get(java.util.Calendar.DAY_OF_MONTH));
        long target = midnight(Integer.parseInt(day.substring(0, 4)), Integer.parseInt(day.substring(5, 7)),
                Integer.parseInt(day.substring(8, 10)));
        int days = (int) Math.round((target - today) / 86400000.0);
        if (days < 0) return "late";
        if (days == 0) return "today";
        if (days == 1) return "tomorrow";
        return days + "d";
    }

    private static long midnight(int y, int m, int d) {
        java.util.Calendar c = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
        c.clear();
        c.set(y, m - 1, d);
        return c.getTimeInMillis();
    }
}
