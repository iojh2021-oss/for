package app.didehban;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeSensorsPlugin.class);
        registerPlugin(NativeAudioPlugin.class);
        registerPlugin(NativeBackgroundPlugin.class);
        super.onCreate(savedInstanceState);
        // صفحه هنگام پایش خاموش نشود
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // اندروید ۱۳+: بدون مجوز اعلان، اعلان ثابت و دکمه‌ی توقف نمایش داده نمی‌شود
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4101);
        }
    }

    /** وقتی پایش روشن است، وب‌ویو را از «پنهان» شدن و خوابیدن تایمرها بازمی‌داریم. */
    private void keepWebAlive() {
        if (!MonitorService.running) return;
        try {
            if (getBridge() == null) return;
            WebView wv = getBridge().getWebView();
            if (wv == null) return;
            wv.onResume();
            wv.resumeTimers();
            wv.dispatchWindowVisibilityChanged(View.VISIBLE);
        } catch (Exception ignored) {
        }
    }

    private void keepWebAliveSoon() {
        keepWebAlive();
        h.postDelayed(new Runnable() {
            @Override
            public void run() {
                keepWebAlive();
            }
        }, 300);
        h.postDelayed(new Runnable() {
            @Override
            public void run() {
                keepWebAlive();
            }
        }, 2000);
    }

    @Override
    public void onPause() {
        super.onPause();
        keepWebAliveSoon();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebAliveSoon();
    }
}
