package com.karansingh.synesis;

import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Downloads paper PDFs into app-private storage and opens them in the system viewer. */
@CapacitorPlugin(name = "PaperFiles")
public class PaperFilesPlugin extends Plugin {
    private File dir() {
        File folder = new File(getContext().getFilesDir(), "papers");
        if (!folder.exists()) folder.mkdirs();
        return folder;
    }

    private File paper(String name) {
        String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
        return new File(dir(), safe.endsWith(".pdf") ? safe : safe + ".pdf");
    }

    @PluginMethod
    public void isWifi(PluginCall call) {
        ConnectivityManager manager = (ConnectivityManager) getContext().getSystemService("connectivity");
        boolean wifi = manager != null && manager.isDefaultNetworkActive()
                && manager.getNetworkCapabilities(manager.getActiveNetwork()) != null
                && manager.getNetworkCapabilities(manager.getActiveNetwork())
                        .hasTransport(NetworkCapabilities.TRANSPORT_WIFI);
        call.resolve(new JSObject().put("wifi", wifi));
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String name = call.getString("name");
        if (url == null || name == null) {
            call.reject("url and name are required");
            return;
        }
        call.setKeepAlive(true);
        bridge.execute(() -> {
            try {
                File target = paper(name);
                if (target.exists() && target.length() > 0) {
                    call.resolve(new JSObject().put("path", target.getAbsolutePath()));
                    return;
                }
                HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                connection.setInstanceFollowRedirects(true);
                connection.setRequestProperty("User-Agent", "Synesis/1.0");
                int status = connection.getResponseCode();
                if (status < 200 || status >= 400) {
                    call.reject("HTTP " + status);
                    return;
                }
                File temp = new File(target.getAbsolutePath() + ".part");
                InputStream in = connection.getInputStream();
                FileOutputStream out = new FileOutputStream(temp);
                byte[] buffer = new byte[8192];
                int read;
                while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                out.close();
                in.close();
                temp.renameTo(target);
                call.resolve(new JSObject().put("path", target.getAbsolutePath()));
            } catch (Exception error) {
                call.reject("Download failed", error);
            }
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        String name = call.getString("name");
        File file = paper(name == null ? "" : name);
        if (!file.exists()) {
            call.reject("Not downloaded");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/pdf");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("No PDF viewer", error);
        }
    }

    @PluginMethod
    public void prune(PluginCall call) {
        int days = call.getInt("days", 14);
        long cutoff = System.currentTimeMillis() - days * 86400000L;
        int removed = 0;
        File[] files = dir().listFiles();
        if (files != null) {
            for (File file : files) {
                if (file.lastModified() < cutoff && file.delete()) removed++;
            }
        }
        call.resolve(new JSObject().put("removed", removed));
    }
}
