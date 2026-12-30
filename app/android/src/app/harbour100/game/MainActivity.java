package app.harbour100.game;
import android.app.Activity;import android.content.Intent;import android.graphics.Color;import android.net.Uri;import android.os.Build;import android.os.Bundle;import android.view.View;import android.view.WindowManager;
import android.webkit.ValueCallback;import android.webkit.WebChromeClient;import android.webkit.WebResourceError;import android.webkit.WebResourceRequest;import android.webkit.WebResourceResponse;import android.webkit.WebSettings;import android.webkit.WebView;import android.webkit.WebViewClient;
/** Shows the newest online version of the game, or the copy inside the app when there is no internet. */
public class MainActivity extends Activity{
  static final String[] SITES={"https://harbour-100.web.app/play/","https://mifzaloppo-fly.github.io/harbour-100/play/"};static final String LOCAL="file:///android_asset/game.html";
  WebView web;int at=0;ValueCallback<Uri[]> pick;
  @Override protected void onCreate(Bundle b){super.onCreate(b);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);if(Build.VERSION.SDK_INT>=28)getWindow().getAttributes().layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    web=new WebView(this);web.setBackgroundColor(Color.rgb(38,9,61));WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setAllowFileAccess(true);s.setSupportZoom(false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(!r.isForMainFrame())return false;String u=r.getUrl().toString();for(String x:SITES)if(u.startsWith(x))return false;if(u.startsWith("https://"))try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(u)));}catch(Exception e){}return true;}
      @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())next();}
      @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame())next();}});
    // lets players choose their own songs
    web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(pick!=null)pick.onReceiveValue(null);pick=cb;Intent i=new Intent(Intent.ACTION_GET_CONTENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"audio/*","video/*"});i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);try{startActivityForResult(i,7);}catch(Exception e){pick=null;return false;}return true;}});
    setContentView(web);web.loadUrl(SITES[0]);web.requestFocus();full();}
  @Override protected void onActivityResult(int q,int r,Intent d){super.onActivityResult(q,r,d);if(q!=7||pick==null)return;Uri[] u=null;if(r==RESULT_OK&&d!=null){if(d.getClipData()!=null){int n=d.getClipData().getItemCount();u=new Uri[n];for(int i=0;i<n;i++)u[i]=d.getClipData().getItemAt(i).getUri();}else if(d.getData()!=null)u=new Uri[]{d.getData()};}pick.onReceiveValue(u);pick=null;}
  void next(){at++;final String u=at<SITES.length?SITES[at]:LOCAL;if(at<=SITES.length)web.post(new Runnable(){public void run(){web.loadUrl(u);}});}
  void full(){web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);}
  @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)full();}
  long last=0;@Override public void onBackPressed(){long n=System.currentTimeMillis();if(n-last<700){finish();return;}last=n;web.evaluateJavascript("for(const t of['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'Escape',key:'Escape'}))",null);}
  // Circle/B on a controller would otherwise also arrive as the phone's Back button
  @Override public boolean dispatchKeyEvent(android.view.KeyEvent e){return e.getKeyCode()==android.view.KeyEvent.KEYCODE_BACK&&(e.getFlags()&android.view.KeyEvent.FLAG_FALLBACK)!=0||super.dispatchKeyEvent(e);}
  @Override protected void onPause(){super.onPause();web.onPause();}
  @Override protected void onResume(){super.onResume();web.onResume();full();}
  @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
