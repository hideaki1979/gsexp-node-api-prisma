// まずはexpressを使えるようにしましょう。
const express = require("express");

// 以下で実行し、appの中にexpressの機能を使えるようにしています。
const app = express();

// CORS対策
const cors = require("cors");

// ここで新しく読み込み
// const { PrismaClient } = require("@prisma/client");
const { PrismaClient } = require("./generated/prisma");

// パスワードハッシュ化
const bcrypt = require("bcrypt");

// JWT
const jwt = require("jsonwebtoken");

// 環境変数=秘密の鍵が使えるようにdotenvを記述して使えるようにします🤗
require("dotenv");

const PORT = 8888;  // 好きな番号でOKです。localhost:8888になります。

// PrismaClientを使えるように準備する。
const prisma = new PrismaClient();

// express.jsonより上に必ず記述！（これをしないとCORS解消出来ない！）
app.use(cors());

app.use(express.json());

// ミドルウェア=レストランの入り口 で 「予約がしてる？」の確認のようなイメージ🤗
// 予約（＝トークン）がある人 → 店内（＝APIの処理）に進める
// 予約がない人 → 入れない（エラーになる）
const authenticateToken = (req, res, next) => {
    console.log("Authorization ヘッダー:", req.headers.authorization);

    const token = req.headers.authorization?.split(" ")[1]; //予約（トークン）を取り出す
    console.log("抽出されたトークン:", token);

    if (!token) {
        // 予約（トークン）がない場合は入れない
        return res.status(401).json({ message: "認証トークンが必要です。" });
    }

    try {
        const decoded = jwt.verify(token, process.env.KEY); //予約（トークン）を確認
        console.log("デコード結果:", decoded);

        req.user = decoded; //OKならユーザー情報を設定🤗
        next(); // 店（APIの処理）に進める
    } catch (error) {
        console.log("JWT 検証エラー:", error);
        return res.status(403).json({ message: "無効なトークンです。" });
    }
};

// 1. ここから簡単にAPIを作ります
app.get('/', (req, res) => {
    res.send("<h1>APIを作っているよ！！！</h1>");
});

// 2. 宿題を書く(新規ユーザー登録のAPIを作成)
app.post('/api/auth/register', async (req, res) => {
    // 送られるものを抜き出す。分割代入というes6で登場した機能を使う
    const { username, email, password } = req.body;

    const hashedPass = await bcrypt.hash(password, 10);

    // ここの[user]はモデル名のUserになります。
    const user = await prisma.user.create({
        data: {
            username,
            email,
            password: hashedPass,
        }
    });
    return res.json({ user });
})

// ログインAPI
app.post("/api/auth/login", async (req, res) => {
    // email,passwordをチェックするために取得します🤗
    const { email, password } = req.body;

    //whereはSQL等で出てくる条件を絞るおまじないです🤗（正確にはSQL文です🤗）
    const user = await prisma.user.findUnique({ where: { email } });

    // emailがあるかないかを先ほどuserのところの箱に収納したので、if文でチェックします🤗
    if (!user) {
        return res.status(401).json({
            error: "そのユーザーは存在しません",
        });
    }

    // パスワードチェックの記述になります🤗
    const isPasswordCheck = await bcrypt.compare(password, user.password);

    // passwordがあるかないか、送られてきたものと、保存されているものをチェックしています🤗
    if (!isPasswordCheck) {
        return res.status(401).json({
            error: "そのパスワードは間違っていますよ！！",
        });
    }

    // token: チケット(乗車券・入場券)のイメージです。
    const token = jwt.sign({ id: user.id }, process.env.KEY, {
        expiresIn: "1d",
    });

    // チケットを発行して使えるようにします。
    return res.json({ token })

    // この下は消さない
});

// 投稿API authenticateTokenは次のページで記述しています🤗
app.post("/api/post", authenticateToken, async (req, res) => {
    console.log("現在のユーザー ID:", req.user.id);
    //userのidをチェックします🤗が流れとしては次のページを参考にしてください🤗

    const { content } = req.body;
    console.log(content, "content");
    // contentが空の時=文字が入力されていないのでここでエラーでDBにデータを送らないようにする🤗
    if (!content) {
        return res.status(400).json({ message: "投稿内容が入力されていません" });
    }

    try {
        // 成功した時にprismaを使用してデータを登録する🤗
        const post = await prisma.post.create({
            data: {
                content,
                authorId: req.user.id,
            },
            include: {
                //ここはポイントになります！
                // Prismaのリレーションされたテーブルの情報を取得するか（trueなので取得する）
                author: true,
            },
        });
        res.status(201).json(post);
    } catch (err) {
        console.log(err, "エラー内容");
        res.status(500).json({ message: "サーバーエラーです。" });
    }

    // この下は消さない
});

// 投稿API authenticateTokenは次のページで記述しています🤗
app.get("/api/posts", async (req, res) => {

    try {
        // 成功した時にprismaを使用してデータを登録する🤗
        const post = await prisma.post.findMany({
            take: 10,  // これで最新の10件を取得できる。超便利！！！
            orderBy: { createdAt: "desc" },
            include: {
                // リレーションのテーブル情報取得も行う
                author: true
            }
        });
        res.status(200).json(post);
    } catch (err) {
        console.log(err, "エラー内容");
        res.status(500).json({ message: "サーバーエラーです。" });
    }

    // この下は消さない
});


// ここでサーバーを起動させます。ここから下に処理を書かないこと！！！！！
app.listen(PORT, () => console.log("server start!!!!!"));