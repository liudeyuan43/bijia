<img src="screenshots/icon.svg" width="88" alt="比价簿省字图标">

# 比价簿 · Android

搜一次商品，核对淘宝、京东、抖音和拼多多的同款报价，算出含运费的总价和单件价。保存商品链接后，点比价表里的「直达」就能回到对应商品。

**[下载最新版 APK](https://raw.githubusercontent.com/liudeyuan43/bijia/main/downloads/Bijia.apk)**　·　[版本说明](https://github.com/liudeyuan43/bijia/releases/latest)　·　[仓库内备用下载](https://github.com/liudeyuan43/bijia/raw/refs/heads/main/downloads/Bijia.apk)　·　[校验值](downloads/SHA256SUMS)

支持 Android 8.0 及以上，建议使用新版 Android System WebView。免费使用，无需注册。独立测试版，未上架应用商店。价格以平台结算页为准。

| 首页 | 一键打开商品（虚构报价） |
| --- | --- |
| <img src="screenshots/Bijia-home.png" width="290" alt="比价簿首页"> | <img src="screenshots/Bijia-demo.png" width="290" alt="比价表示例"> |

## 怎么比价

1. 输入品牌、型号和规格，例如「纯牛奶 250 mL × 12 盒」。点「比价」后确认是否查询四家公开搜索页。每站最多约 10 秒，可跳过或停止。
2. 从候选中确认商品，核对版本、包装、定金和优惠条件。每单每个平台保留一份报价。重新查价不替换已确认的价格，手动确认可覆盖。
3. 到手价按总价减优惠再加运费计算。若已填结算总价，不要再重复加减。按每件价排名时先核对单位，排名使用未舍入值。
4. 点「直达」或最低价商品按钮，交给手机上的购物应用或浏览器打开。网页可能要求登录或跳转，短链有时会失效。没有链接时可以点「补链接」，粘贴对应平台的商品分享文字。
5. 也可从购物应用分享纯文字到比价簿，或点「导入报价」。只有链接时可先保存，之后再打开填价。只含口令或图片时需自行补充商品网址和价格。

**查询限制**　没有接入平台官方商品接口。应用仅尝试从未登录的公开搜索页首屏识别标题、价格和链接，部分页面可用商品编号生成链接。验证、动态布局或地区限制都可能导致四家均无结果。遇到这种情况可以通过「去搜同款」打开外部搜索，或自行导入报价。抖音可能需要切换商品栏。慢慢买仅提供外部搜索入口。只有已确认价格参加排名，不保证全网最低。

## 安装和更新

- 下载本项目的 Bijia.apk，核对来源及签名后由 Android 系统安装。包名为 `cn.qingbi.pocket`。
- 当前版本 1.1.0。点「帮助 → 检查更新」手动查询 GitHub 最新正式发行版，点「版本下载」查看。不会在后台安装。签名相同且版本号更高时可直接覆盖安装。卸载会清空本地记录。
- 发布证书 SHA-256 为 `1e4148b24fe6ea27e99da96863dcb81544cd85b1d86cc0c458fc23bcb69f9a1a`，可用 Android SDK 的 `apksigner verify --print-certs Bijia.apk` 核对。

## 隐私与平台说明

应用仅申请联网权限。无自建服务器，不主动读取剪贴板。最近 50 张比价单、价格、链接和候选保存在本机，可在首页清空。查价时关键词会发送到相应网站。主动检查更新时访问 GitHub，不发送比价记录。外部商品链接由对应应用或浏览器处理，短链接可能含推广参数。请勿导入含私人信息的分享文字。各平台名仅用于描述兼容性，本应用与这些平台没有隶属或授权关系。「省」字图标以手绘矢量路径构成。

## 本地构建与验证

- 在 Bash 环境安装 JDK 17 或 21、Android platform 35、Build Tools 35.0.0 和 zip。设置 ANDROID_HOME，或分别设置 BT 和 SDK 指向构建工具目录及 android.jar。默认使用 javac，也可设 ECJ 为 Eclipse 编译器 jar 路径。发布包使用 ECJ 3.38.0。
- 设置 KEYSTORE 为自己的单密钥签名文件路径，PASS 为证书库及签名密钥共同密码。在项目根目录执行 `bash build.sh`。切勿提交签名文件或密码。自签包不能覆盖本项目发布的不同签名版本。
- 测试使用 Node.js、Playwright 和 Chromium，CHROME 可指定浏览器路径。执行 `node tests/check.js`。本地测试模拟 Android 调用和商品页面，验证金额、排序、链接传递、历史迁移及更新提示。未做 Android 真机或四家线上端到端验证。
