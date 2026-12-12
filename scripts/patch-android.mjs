#!/usr/bin/env node
// يضيف أذونات الكاميرا والميكروفون إلى مشروع أندرويد المولّد بواسطة Capacitor،
// ويطلبها وقت التشغيل، حتى تعمل المكالمات الصوتية والفيديو داخل التطبيق.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

const androidRoot = join(process.cwd(), 'android');
const manifestPath = join(androidRoot, 'app/src/main/AndroidManifest.xml');

const PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.CAMERA',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
];

function patchManifest() {
  let xml = readFileSync(manifestPath, 'utf8');
  const missing = PERMISSIONS.filter((permission) => !xml.includes(`android:name="${permission}"`));
  if (missing.length) {
    const block = missing.map((permission) => `    <uses-permission android:name="${permission}" />`).join('\n');
    xml = xml.replace(/(\r?\n)(\s*)<application/, `$1${block}$1$2<application`);
    writeFileSync(manifestPath, xml);
    console.log(`[android] أُضيفت أذونات: ${missing.join(', ')}`);
  } else {
    console.log('[android] الأذونات موجودة بالفعل');
  }
}

function findMainActivity(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

function patchMainActivity() {
  const mainActivity = findMainActivity(join(androidRoot, 'app/src/main/java'));
  if (!mainActivity) {
    console.warn('[android] لم يُعثر على MainActivity.java — تخطّي طلب الأذونات');
    return;
  }

  const current = readFileSync(mainActivity, 'utf8');
  if (current.includes('requestCallPermissions')) {
    console.log('[android] طلب الأذونات مضاف مسبقاً');
    return;
  }

  const packageName = (current.match(/package\s+([\w.]+);/) || [])[1] || 'app.tawasul.chat';
  const content = `package ${packageName};

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int CALL_PERMISSIONS_REQUEST = 4401;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestCallPermissions();
    }

    // المكالمات الصوتية والفيديو تحتاج الميكروفون والكاميرا.
    private void requestCallPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }
        String[] permissions = new String[] { Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA };
        boolean missing = false;
        for (String permission : permissions) {
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
                missing = true;
            }
        }
        if (missing) {
            ActivityCompat.requestPermissions(this, permissions, CALL_PERMISSIONS_REQUEST);
        }
    }
}
`;

  writeFileSync(mainActivity, content);
  console.log(`[android] طلب أذونات المكالمات مضاف إلى ${mainActivity}`);
}

patchManifest();
patchMainActivity();
