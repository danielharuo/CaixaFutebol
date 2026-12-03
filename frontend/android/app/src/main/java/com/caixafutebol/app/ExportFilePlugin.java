package com.caixafutebol.app;

import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Salva em Downloads via MediaStore e compartilha com content:// do sistema.
 * Evita FileProvider do cache, que derruba o app em alguns Xiaomi/MIUI.
 */
@CapacitorPlugin(name = "ExportFile")
public class ExportFilePlugin extends Plugin {

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        try {
            Uri uri = writeToDownloads(call);
            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            result.put("fileName", call.getString("fileName", "arquivo"));
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Falha ao salvar em Downloads: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void saveAndShare(PluginCall call) {
        try {
            String mimeType = call.getString("mimeType", "application/octet-stream");
            String fileName = call.getString("fileName", "arquivo");
            Uri uri = writeToDownloads(call);

            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType(mimeType);
            share.putExtra(Intent.EXTRA_STREAM, uri);
            share.putExtra(Intent.EXTRA_SUBJECT, fileName);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(share, call.getString("dialogTitle", "Salvar ou compartilhar"));
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);

            JSObject result = new JSObject();
            result.put("uri", uri.toString());
            result.put("fileName", fileName);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Falha ao salvar/compartilhar: " + e.getMessage(), e);
        }
    }

    private Uri writeToDownloads(PluginCall call) throws Exception {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String data = call.getString("data");

        if (fileName == null || fileName.trim().isEmpty()) {
            throw new IllegalArgumentException("fileName obrigatório");
        }
        if (data == null || data.isEmpty()) {
            throw new IllegalArgumentException("data (base64) obrigatório");
        }

        byte[] bytes = Base64.decode(data, Base64.DEFAULT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
            values.put(MediaStore.Downloads.IS_PENDING, 1);

            Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            Uri uri = getContext().getContentResolver().insert(collection, values);
            if (uri == null) {
                throw new IllegalStateException("MediaStore não retornou URI");
            }

            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
                if (out == null) {
                    throw new IllegalStateException("Não foi possível abrir OutputStream");
                }
                out.write(bytes);
                out.flush();
            }

            values.clear();
            values.put(MediaStore.Downloads.IS_PENDING, 0);
            getContext().getContentResolver().update(uri, values, null, null);
            return uri;
        }

        File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IllegalStateException("Pasta Downloads indisponível");
        }
        File file = new File(dir, fileName);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
            out.flush();
        }
        return Uri.fromFile(file);
    }
}
