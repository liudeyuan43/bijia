package cn.qingbi.pocket;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.content.*;
import android.net.Uri;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.*;

public class Main extends Activity {
    WebView ui;
    Uri pendingPhoto;
    boolean loadingPhoto;
    static final int PICK_PHOTO=23;
    static final String HOME = "https://bijia.invalid/";
    String incoming, result;
    boolean ready,checking;
    static final String RELEASES="https://github.com/liudeyuan43/bijia/releases/latest";
    static final String[] NAMES={"淘宝","京东","抖音","拼多多"};
    static final String[][] DOMAINS={{"taobao.com","tmall.com","tb.cn","tmall.hk","taobao.cn"},{"jd.com","jd.hk","3.cn","jd.cn"},{"douyin.com","jinritemai.com","douyinec.com","douyinmall.com"},{"yangkeduo.com","pinduoduo.com","pdd.cn"}};
    static String url(int i,String q) {
        String k=Uri.encode(q);
        switch(i){
            case 0:return "https://s.taobao.com/search?q="+k;
            case 1:return "https://so.m.jd.com/ware/search.action?keyword="+k;
            case 2:return "https://www.douyin.com/search/"+k+"?type=commodity";
            case 3:return "https://mobile.yangkeduo.com/search_result.html?search_key="+k;
            default:return "https://m.manmanbuy.com/search.aspx?key="+k;
        }
    }
    static boolean allowed(String s,int i){
        if(i<0||i>=4||s==null||s.length()>2000||s.indexOf('\\')>=0)return false;
        try{
            java.net.URI u=new java.net.URI(s);
            String h=u.getHost();
            if(h==null||!"https".equalsIgnoreCase(u.getScheme())||u.getRawUserInfo()!=null||u.getPort()!=-1)return false;
            h=h.toLowerCase(Locale.ROOT);
            for(String d:DOMAINS[i]) if(h.equals(d)||h.endsWith("."+d))return true;
        }catch(Exception ignored){}
        return false;
    }
    protected void onCreate(Bundle b){
        super.onCreate(b);
        ui=new WebView(this);
        WebSettings s=ui.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);s.setAllowFileAccess(false);
        CookieManager.getInstance().setAcceptCookie(false);
        ui.addJavascriptInterface(new Bridge(),"Pocket");
        ui.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String u=req.getUrl().toString();
                if(u.startsWith(HOME)){
                    String f=u.substring(HOME.length());
                    if(f.isEmpty()) f="index.html";
                    if(f.matches("index[.]html|ui[.]css|app[.]js|model[.]js|features[.]js|photo[.]js|ocr/(core[.]js|core[.]wasm|chi_sim[.]traineddata|NOTICE[.]txt|LICENSE[.]txt)")){
                        try{return new WebResourceResponse(f.endsWith("js")?"application/javascript":f.endsWith("css")?"text/css":f.endsWith("html")?"text/html":f.endsWith("txt")?"text/plain":"application/octet-stream",f.endsWith("wasm")||f.endsWith("traineddata")?null:"UTF-8",getAssets().open(f));}catch(IOException e){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            public void onPageFinished(WebView w,String u){if(HOME.equals(u)){ready=true;deliver();}}
        });
        setContentView(ui);
        if(b!=null){incoming=b.getString("share");result=b.getString("result");}
        else receive(getIntent());
        ui.loadUrl(HOME);
    }
    void receive(Intent i){
        if(Intent.ACTION_SEND.equals(i.getAction())){
            if(i.getType()!=null&&i.getType().startsWith("image/")){
                Object stream=i.getParcelableExtra(Intent.EXTRA_STREAM);
                if(stream instanceof Uri)pendingPhoto=(Uri)stream;
                setIntent(new Intent());deliver();return;
            }
            CharSequence share=i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            String t=share==null?null:share.toString();
            if(t!=null)incoming=t.substring(0,Math.min(8000,t.length()));
            setIntent(new Intent());
            deliver();
        }
    }
    protected void onNewIntent(Intent i){super.onNewIntent(i);receive(i);}
    protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putString("share",incoming);b.putString("result",result);}
    protected void onActivityResult(int request,int code,Intent i){
        super.onActivityResult(request,code,i);
        if(request==PICK_PHOTO&&code==RESULT_OK&&i!=null){
            pendingPhoto=i.getData();deliver();
        }
        if(request==9&&code==RESULT_OK&&i!=null){result=i.getStringExtra("data");deliver();}
    }
    void deliver(){
        if(!ready)return;
        if(pendingPhoto!=null){
            Uri src=pendingPhoto;pendingPhoto=null;
            if("content".equals(src.getScheme())&&!loadingPhoto)readPicture(src);
        }
        if(result!=null){ui.evaluateJavascript("window.scanned("+JSONObject.quote(result)+")",null);result=null;}
        if(incoming!=null){ui.evaluateJavascript("window.received("+JSONObject.quote(incoming)+")",null);incoming=null;}
    }
    // Take only the selected image. Bound the decoded pixels before passing it to the offline UI.
    void readPicture(Uri src){
        loadingPhoto=true;
        new Thread(()->{
            Bitmap bitmap=null;
            String encoded="";
            try{
                BitmapFactory.Options opts=new BitmapFactory.Options();
                opts.inJustDecodeBounds=true;
                try(InputStream in=getContentResolver().openInputStream(src)){
                    BitmapFactory.decodeStream(in,null,opts);
                }
                if(opts.outHeight<=0||opts.outWidth<=0)throw new IOException();
                opts.inJustDecodeBounds=false;opts.inSampleSize=1;
                while((long)opts.outWidth*opts.outHeight/opts.inSampleSize/opts.inSampleSize>3600000 ||
                      Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>4200)opts.inSampleSize*=2;
                try(InputStream in=getContentResolver().openInputStream(src)){
                    bitmap=BitmapFactory.decodeStream(in,null,opts);
                }
                if(bitmap==null)throw new IOException();
                ByteArrayOutputStream buf=new ByteArrayOutputStream();
                if(bitmap.compress(Bitmap.CompressFormat.JPEG,94,buf))encoded=android.util.Base64.encodeToString(buf.toByteArray(),android.util.Base64.NO_WRAP);
            }catch(Exception | OutOfMemoryError ignored){}finally{if(bitmap!=null)bitmap.recycle();}
            final String jpeg=encoded;
            runOnUiThread(()->{
                loadingPhoto=false;
                if(!ready||isDestroyed())return;
                if(jpeg.isEmpty())Toast.makeText(this,"未能读取图片，请选一张较小的截图",Toast.LENGTH_LONG).show();
                else ui.evaluateJavascript("window.photoInput('data:image/jpeg;base64,"+jpeg+"')",null);
            });
        },"picture-reader").start();
    }
    public void onBackPressed(){
        ui.evaluateJavascript("window.backStep && window.backStep()",v->{if(!"true".equals(v))finish();});
    }
    protected void onDestroy(){ready=false;ui.destroy();super.onDestroy();}
    void browse(String link){
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(link)).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(ActivityNotFoundException | SecurityException e){Toast.makeText(Main.this,"未能打开，请检查浏览器或购物应用",Toast.LENGTH_LONG).show();}
    }
    // Check only on explicit request. Never fetch or install the APK in the background.
    void checkLatest(){
        if(checking)return;
        checking=true;
        new Thread(()->{
            String tag="";
            java.net.HttpURLConnection c=null;
            try{
                c=(java.net.HttpURLConnection)new java.net.URL("https://api.github.com/repos/liudeyuan43/bijia/releases/latest").openConnection();
                c.setConnectTimeout(5000);c.setReadTimeout(5000);c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent","Bijia-Android");
                if(c.getResponseCode()==200){
                    try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        byte[] data=new byte[4096];int n;
                        while((n=in.read(data))!=-1){
                            if(out.size()+n>262144)throw new IOException();
                            out.write(data,0,n);
                        }
                        String t=new JSONObject(out.toString("UTF-8")).optString("tag_name");
                        if(t.matches("v[0-9]{1,6}[.][0-9]{1,6}[.][0-9]{1,6}"))tag=t;
                    }
                }
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
            final String version=tag;
            runOnUiThread(()->{
                checking=false;
                if(ready&&!isDestroyed())ui.evaluateJavascript("window.onRelease("+JSONObject.quote(version)+")",null);
            });
        },"release-check").start();
    }
    class Bridge {
        @JavascriptInterface public void photo(){
            runOnUiThread(()->{
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),PICK_PHOTO);}
                catch(ActivityNotFoundException e){Toast.makeText(Main.this,"可从相册分享截图到比价簿",Toast.LENGTH_LONG).show();}
            });
        }
        @JavascriptInterface public void night(boolean dark){
            runOnUiThread(()->{
                int color=android.graphics.Color.parseColor(dark?"#11231f":"#f5f7f5");
                getWindow().setStatusBarColor(color);getWindow().setNavigationBarColor(color);
                getWindow().getDecorView().setSystemUiVisibility(dark?0:
                    android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            });
        }
        @JavascriptInterface public void updates(){runOnUiThread(()->checkLatest());}
        @JavascriptInterface public void releases(){runOnUiThread(()->browse(RELEASES));}
        @JavascriptInterface public void scan(String q,int platform,String key){
            if(q==null||q.trim().isEmpty()||q.length()>100||platform< -1||platform>3||key==null||key.length()>64)return;
            runOnUiThread(()->startActivityForResult(new Intent(Main.this,Scan.class).putExtra("query",q).putExtra("platform",platform).putExtra("key",key),9));
        }
        @JavascriptInterface public void open(int i,String q,String link){
            if(i<0||i>4||q==null||q.length()>100)return;
            runOnUiThread(()->{
                if(link==null||link.isEmpty())browse(url(i,q));
                else if(allowed(link,i))browse(link);
                else Toast.makeText(Main.this,"链接与平台不符，请核对商品网址",Toast.LENGTH_LONG).show();
            });
        }
        @JavascriptInterface public void copy(String t){
            if(t!=null&&t.length()<=5000)runOnUiThread(()->getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("比价簿",t)));
        }
    }
}
