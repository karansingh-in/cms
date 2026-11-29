package com.karansingh.synesis;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.karansingh.synesis.widget.SynesisWidgetPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SynesisWidgetPlugin.class);
        registerPlugin(PaperFilesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
