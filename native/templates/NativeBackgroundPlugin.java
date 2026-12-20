package app.didehban;

import android.content.Context;
import android.content.Intent;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

/**
 * پل جاوااسکریپت ↔ سرویس پس‌زمینه:
 * start/stop سرویس پیش‌زمینه، به‌روزرسانی متن اعلان، هشدار بومی،
 * و در زمان پنهان‌بودن صفحه، ارسال دسته‌ی نمونه‌های شتاب‌سنج (چون مرورگر داخل وب‌ویو رویداد حرکت را قطع می‌کند).
 */
@CapacitorPlugin(name = "NativeBackground")
public class NativeBackgroundPlugin extends Plugin implements SensorEventListener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SensorManager sm;
    private Sensor acc;
    private boolean accOn = false;
    private final long[] tBuf = new long[600];
    private final float[] xBuf = new float[600];
    private final float[] yBuf = new float[600];
    private final float[] zBuf = new float[600];
    private int nBuf = 0;
    private final Runnable flusher = new Runnable() {
        @Override
        public void run() {
            flush();
            if (accOn) main.postDelayed(this, 1000);
        }
    };

    @Override
    public void load() {
        MonitorService.onStop = new Runnable() {
            @Override
            public void run() {
                notifyListeners("stopRequested", new JSObject());
            }
        };
    }

    @PluginMethod
    public void start(final PluginCall call) {
        final Context ctx = getContext();
        try {
            MonitorService.state = 0;
            MonitorService.error = "";
            Intent i = new Intent(ctx, MonitorService.class).setAction(MonitorService.ACTION_START);
            String t = call.getString("title");
            String x = call.getString("text");
            if (t != null) i.putExtra("title", t);
            if (x != null) i.putExtra("text", x);
            ContextCompat.startForegroundService(ctx, i);
        } catch (Exception e) {
            JSObject r = new JSObject();
            r.put("active", false);
            r.put("error", "start: " + e.getClass().getSimpleName() + " " + e.getMessage());
            call.resolve(r);
            return;
        }
        final long t0 = SystemClock.elapsedRealtime();
        main.post(new Runnable() {
            @Override
            public void run() {
                boolean pending = MonitorService.state == 0 && SystemClock.elapsedRealtime() - t0 < 3000;
                if (pending) {
                    main.postDelayed(this, 100);
                    return;
                }
                call.resolve(status());
            }
        });
    }

    private JSObject status() {
        JSObject r = new JSObject();
        Context ctx = getContext();
        r.put("active", MonitorService.running && MonitorService.state == 1);
        r.put("error", MonitorService.error);
        boolean notif = true;
        try {
            notif = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
        } catch (Exception ignored) {
        }
        r.put("notif", notif);
        boolean batt = true;
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
                batt = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
            }
        } catch (Exception ignored) {
        }
        r.put("batteryOk", batt);
        return r;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopAcc();
        try {
            getContext().stopService(new Intent(getContext(), MonitorService.class));
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        String txt = call.getString("text");
        if (txt != null) MonitorService.updateText(txt);
        call.resolve();
    }

    @PluginMethod
    public void alert(PluginCall call) {
        String ttl = call.getString("title", "دیده‌بان");
        String txt = call.getString("text", "");
        Integer lv = call.getInt("level", 1);
        MonitorService.alertNow(ttl, txt, lv == null ? 1 : lv);
        call.resolve();
    }

    @PluginMethod
    public void setHidden(PluginCall call) {
        Boolean h = call.getBoolean("hidden", false);
        if (h != null && h && MonitorService.running) startAcc();
        else stopAcc();
        call.resolve();
    }

    @PluginMethod
    public void requestBattery(PluginCall call) {
        try {
            Intent i;
            if (Build.VERSION.SDK_INT >= 23) {
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
            } else {
                i = new Intent(Settings.ACTION_SETTINGS);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent i2 = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                i2.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i2);
                call.resolve();
            } catch (Exception e2) {
                call.reject("battery settings: " + e2.getMessage());
            }
        }
    }

    // ---------- شتاب‌سنج بومی در زمان پنهان‌بودن صفحه ----------
    private void startAcc() {
        if (accOn) return;
        if (sm == null) sm = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        acc = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (acc == null) return;
        nBuf = 0;
        accOn = sm.registerListener(this, acc, SensorManager.SENSOR_DELAY_GAME);
        if (accOn) main.postDelayed(flusher, 1000);
    }

    private void stopAcc() {
        if (sm != null && accOn) sm.unregisterListener(this);
        accOn = false;
        main.removeCallbacks(flusher);
        nBuf = 0;
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (!accOn || e.values == null || e.values.length < 3) return;
        if (nBuf >= tBuf.length) return; // پر شد؛ نمونه‌های اضافه تا فلش بعدی دور ریخته می‌شوند
        tBuf[nBuf] = e.timestamp / 1000000L; // نانوثانیه از بوت ← میلی‌ثانیه (همان مبنای elapsedRealtime)
        xBuf[nBuf] = e.values[0];
        yBuf[nBuf] = e.values[1];
        zBuf[nBuf] = e.values[2];
        nBuf++;
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
    }

    private void flush() {
        int n = nBuf;
        if (n == 0) return;
        JSArray s = new JSArray();
        for (int i = 0; i < n; i++) {
            JSONArray row = new JSONArray();
            try {
                row.put(tBuf[i]);
                row.put((double) xBuf[i]);
                row.put((double) yBuf[i]);
                row.put((double) zBuf[i]);
            } catch (Exception ignored) {
            }
            s.put(row);
        }
        nBuf = 0;
        JSObject o = new JSObject();
        o.put("nowMs", SystemClock.elapsedRealtimeNanos() / 1000000L);
        o.put("s", s);
        notifyListeners("motion", o);
    }

    @Override
    protected void handleOnDestroy() {
        stopAcc();
        MonitorService.onStop = null;
        try {
            getContext().stopService(new Intent(getContext(), MonitorService.class));
        } catch (Exception ignored) {
        }
        super.handleOnDestroy();
    }
}
