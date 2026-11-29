package com.karansingh.synesis.widget;

import android.appwidget.AppWidgetProvider;
import android.content.Context;

public class CourseWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, android.appwidget.AppWidgetManager manager, int[] ids) {
        WidgetViews.refresh(context);
    }
}
