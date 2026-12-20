package app.didehban;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

/**
 * سرویس پیش‌زمینه‌ی دیده‌بان: تا وقتی کاربر «توقف رادار» را نزده، پردازش را زنده نگه می‌دارد
 * (اعلان ثابت + قفل بیداری CPU + نوع سرویس میکروفون/دوربین). خودِ تحلیل در جاوااسکریپت صفحه انجام می‌شود.
 */
public class MonitorService extends Service {
    public static final String ACTION_START = "app.didehban.START";
    public static final String ACTION_STOP = "app.didehban.STOP";
    public static final String CH_RUN = "didehban_run";
    public static final String CH_ALERT = "didehban_alert";
    private static final int ID_RUN = 4101;
    private static final int ID_ALERT = 4102;

    /** 0 = هنوز نامعلوم، 1 = شروع شد، -1 = شروع نشد */
    public static volatile int state = 0;
    public static volatile String error = "";
    public static volatile boolean running = false;
    /** وقتی کاربر دکمه‌ی توقف اعلان را می‌زند (روی ترد اصلی اجرا می‌شود) */
    public static volatile Runnable onStop = null;

    private static MonitorService inst;
    private PowerManager.WakeLock wl;
    private final Handler main = new Handler(Looper.getMainLooper());
    private String title = "دیده‌بان در حال پایش";
    private String text = "رادار روشن است";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String act = intent == null ? null : intent.getAction();
        if (ACTION_STOP.equals(act)) {
            Runnable r = onStop;
            if (r != null) {
                main.post(r);
                // اگر صفحه (جاوااسکریپت) جواب نداد، خود سرویس بعد از چند ثانیه بسته می‌شود
                main.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        stopSelf();
                    }
                }, 4000);
            } else {
                stopSelf();
            }
            return START_NOT_STICKY;
        }
        if (intent != null) {
            if (intent.getStringExtra("title") != null) title = intent.getStringExtra("title");
            if (intent.getStringExtra("text") != null) text = intent.getStringExtra("text");
        }
        inst = this;
        makeChannels();
        boolean ok = goForeground();
        if (ok) {
            acquireWake();
            running = true;
            error = "";
            state = 1;
        } else {
            running = false;
            state = -1;
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private boolean granted(String perm) {
        return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean goForeground() {
        Notification n = build(CH_RUN, title, text, false);
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                int type = 0;
                if (granted(Manifest.permission.RECORD_AUDIO)) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
                if (granted(Manifest.permission.CAMERA)) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
                if (type == 0 && Build.VERSION.SDK_INT >= 34) type = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE;
                startForeground(ID_RUN, n, type);
            } else {
                startForeground(ID_RUN, n);
            }
            return true;
        } catch (Exception e1) {
            error = "fgs: " + e1.getClass().getSimpleName() + " " + e1.getMessage();
            // دوباره با نوع «کاربرد ویژه» (اگر مجوز میکروفون/دوربین مشکل داشت)
            try {
                if (Build.VERSION.SDK_INT >= 34) {
                    startForeground(ID_RUN, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
                } else if (Build.VERSION.SDK_INT >= 29) {
                    startForeground(ID_RUN, n, 0);
                } else {
                    startForeground(ID_RUN, n);
                }
                return true;
            } catch (Exception e2) {
                error = error + " | retry: " + e2.getClass().getSimpleName() + " " + e2.getMessage();
                return false;
            }
        }
    }

    private void acquireWake() {
        try {
            if (wl == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "didehban:monitor");
                    wl.setReferenceCounted(false);
                }
            }
            if (wl != null && !wl.isHeld()) wl.acquire(24L * 3600L * 1000L);
        } catch (Exception ignored) {
        }
    }

    private void makeChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel run = new NotificationChannel(CH_RUN, "پایش دیده‌بان", NotificationManager.IMPORTANCE_LOW);
        run.setDescription("اعلان ثابتِ روشن‌بودن رادار");
        run.setShowBadge(false);
        nm.createNotificationChannel(run);
        NotificationChannel al = new NotificationChannel(CH_ALERT, "هشدار دیده‌بان", NotificationManager.IMPORTANCE_HIGH);
        al.setDescription("هشدار نزدیک‌شدن یا خطر");
        al.enableVibration(true);
        al.setVibrationPattern(new long[]{0, 300, 120, 300, 120, 300});
        nm.createNotificationChannel(al);
    }

    private Notification build(String channel, String ttl, String txt, boolean alert) {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, channel);
        else b = new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_menu_compass);
        b.setContentTitle(ttl);
        b.setContentText(txt);
        b.setStyle(new Notification.BigTextStyle().bigText(txt));
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) {
            open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            b.setContentIntent(PendingIntent.getActivity(this, 1, open, imm | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        if (alert) {
            b.setAutoCancel(true);
            b.setCategory(Notification.CATEGORY_ALARM);
            b.setPriority(Notification.PRIORITY_HIGH);
        } else {
            b.setOngoing(true);
            b.setOnlyAlertOnce(true);
            Intent stop = new Intent(this, MonitorService.class).setAction(ACTION_STOP);
            PendingIntent sp = PendingIntent.getService(this, 2, stop, imm | PendingIntent.FLAG_UPDATE_CURRENT);
            b.addAction(android.R.drawable.ic_menu_close_clear_cancel, "توقف رادار", sp);
        }
        return b.build();
    }

    public static void updateText(String txt) {
        MonitorService s = inst;
        if (s == null || !running) return;
        s.text = txt;
        NotificationManager nm = (NotificationManager) s.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(ID_RUN, s.build(CH_RUN, s.title, txt, false));
    }

    public static void alertNow(String ttl, String txt, int level) {
        MonitorService s = inst;
        if (s == null || !running) return;
        NotificationManager nm = (NotificationManager) s.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            try {
                nm.notify(ID_ALERT, s.build(CH_ALERT, ttl, txt, true));
            } catch (Exception ignored) {
            }
        }
        // لرزش مستقیم هم می‌دهیم چون لرزش اعلان در بعضی گوشی‌ها خاموش است
        try {
            Vibrator v = (Vibrator) s.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) {
                long[] pat = level >= 3 ? new long[]{0, 300, 100, 300, 100, 300} : level == 2 ? new long[]{0, 120, 80, 120} : new long[]{0, 80};
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pat, -1));
                else v.vibrate(pat, -1);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // کاربر برنامه را از لیست اخیر پاک کرد: وب‌ویو هم می‌میرد، پس سرویس بی‌معنی است
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        running = false;
        state = 0;
        inst = null;
        try {
            if (wl != null && wl.isHeld()) wl.release();
        } catch (Exception ignored) {
        }
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(ID_ALERT);
        } catch (Exception ignored) {
        }
        super.onDestroy();
    }
}
