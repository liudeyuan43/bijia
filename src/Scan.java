package cn.qingbi.pocket;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.io.*;

public class Scan extends Activity {
    final Handler h=new Handler(Looper.getMainLooper());
    final JSONArray found=new JSONArray();
    LinearLayout layout;
    TextView info;
    WebView page;
    int index,last,start,token;
    String query,script;
    boolean done;
    protected void onCreate(Bundle state){
        super.onCreate(state);
        query=getIntent().getStringExtra("query");
        start=getIntent().getIntExtra("platform",-1);
        last=start==-1?3:start;index=Math.max(0,start);
        try(Scanner sc=new Scanner(getAssets().open("public.js"),"UTF-8")){script=sc.useDelimiter("\\A").next();}
        catch(IOException e){finish();return;}
        layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
        info=new TextView(this);info.setTextColor(Color.WHITE);info.setTextSize(16);
        info.setBackgroundColor(Color.rgb(7,92,74));info.setPadding(dp(16),dp(14),dp(16),dp(14));layout.addView(info);
        LinearLayout controls=new LinearLayout(this);
        Button stop=new Button(this);stop.setText("停止并返回");stop.setOnClickListener(v->complete());
        Button next=new Button(this);next.setText("跳过此站");next.setOnClickListener(v->record(null,"已跳过"));
        controls.addView(stop,new LinearLayout.LayoutParams(0,-2,1));controls.addView(next,new LinearLayout.LayoutParams(0,-2,1));layout.addView(controls);
        setContentView(layout);load();
    }
    int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
    boolean isSearch(String s){
        if(!Main.allowed(s,index))return false;
        android.net.Uri u=android.net.Uri.parse(s);
        String expected=android.net.Uri.parse(Main.url(index,query)).getHost();
        return expected.equalsIgnoreCase(u.getHost()) && u.getPath()!=null && u.getPath().toLowerCase(Locale.ROOT).contains("search");
    }
    void load(){
        final int t=++token;
        info.setText(Main.NAMES[index]+"  ·  "+(start==-1?index+1:1)+" / "+(start==-1?4:1)+"　正在读取公开搜索页\n仅预览，不在此登录或验证。无结果会自动跳过。");
        page=new WebView(this);
        layout.addView(page,new LinearLayout.LayoutParams(-1,0,1));
        // A separate, read-only WebView with no local interface, storage or credentials.
        page.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        page.setFocusable(false);page.setOnTouchListener((v,e)->true);
        WebSettings s=page.getSettings();s.setJavaScriptEnabled(true);s.setAllowContentAccess(false);s.setAllowFileAccess(false);
        s.setBlockNetworkImage(true);s.setDomStorageEnabled(false);s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setMediaPlaybackRequiresUserGesture(true);
        s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);
        CookieManager.getInstance().setAcceptCookie(false);
        page.setWebViewClient(new WebViewClient(){
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail){
                if(token==t)h.post(()->{if(token==t)record(null,"页面中断，请到平台查看");});
                return true;
            }
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                if(t!=token)return true;
                if(!r.isForMainFrame())return !"https".equals(r.getUrl().getScheme());
                if(isSearch(r.getUrl().toString()))return false;
                h.post(()->{if(token==t)record(null,"页面需跳转，请到平台核价");});return true;
            }
            public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())h.post(()->{if(token==t)record(null,"网络或页面不可用");});
            }
            public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse resp){
                if(r.isForMainFrame())h.post(()->{if(token==t)record(null,"暂时无法访问");});
            }
        });
        page.loadUrl(Main.url(index,query));
        h.postDelayed(()->probe(t),850);
        h.postDelayed(()->{if(token==t)record(null,"未读到公开价");},9800);
    }
    void probe(int t){
        if(t!=token||done)return;
        if(!isSearch(page.getUrl())){h.postDelayed(()->probe(t),1200);return;}
        page.evaluateJavascript(script,raw->{
            if(t!=token||done)return;
            try{
                JSONObject obj=new JSONObject(raw);
                if(obj.optBoolean("gate")){record(null,"需在平台内验证");return;}
                JSONArray a=obj.getJSONArray("items"),safe=new JSONArray();
                for(int j=0;j<Math.min(6,a.length());j++){
                    JSONObject p=a.getJSONObject(j);
                    String title=p.optString("title"),link=p.optString("link");
                    double n=p.optDouble("price",0);
                    if(n<=0||n>9999999||title.length()<3||title.length()>150)continue;
                    safe.put(new JSONObject().put("price",n).put("title",title).put("link",Main.allowed(link,index)&&link.length()<=2000?link:""));
                }
                if(safe.length()>0){record(safe,"");return;}
            }catch(Exception ignored){}
            h.postDelayed(()->probe(t),1100);
        });
    }
    void closePage(){
        token++;h.removeCallbacksAndMessages(null);
        if(page!=null){layout.removeView(page);page.destroy();page=null;}
    }
    void record(JSONArray items,String reason){
        if(done||page==null)return;
        try{found.put(new JSONObject().put("i",index).put("status",reason).put("items",items==null?new JSONArray():items));}
        catch(JSONException ignored){}
        closePage();
        if(index==last)complete();else{index++;h.post(()->load());}
    }
    void complete(){
        if(done)return;
        done=true;closePage();
        try{setResult(RESULT_OK,new Intent().putExtra("data",new JSONObject().put("key",getIntent().getStringExtra("key")).put("rows",found).toString()));}
        catch(JSONException ignored){}
        finish();
    }
    public void onBackPressed(){complete();}
    protected void onDestroy(){done=true;closePage();super.onDestroy();}
}
