const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const mongoose = require('mongoose');

// 이 주소를 통째로 복사해서 붙여넣으세요!
const MONGO_URI = "mongodb+srv://dhttmddnjs704:mack1234@cluster0.znnzv5q.mongodb.net/myTalkDB?retryWrites=true&w=majority&appName=Cluster0";

mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB 데이터베이스 연결 성공!"))
  .catch(err => console.log("❌ DB 연결 실패:", err));

// 유저 데이터 모델 정의
const userSchema = new mongoose.Schema({
  id: { type: String, unique: true, required: true },
  pw: { type: String, required: true },
  img: { type: String, default: 'https://cdn-icons-png.flaticon.com/512/149/149071.png' },
  status: { type: String, default: '안녕하세요! M-Talk입니다.' },
  friends: [String]
});
const User = mongoose.model('User', userSchema);

app.get('/', (req, res) => { res.sendFile(__dirname + '/index.html'); });

io.on('connection', (socket) => {
  // 회원가입
  socket.on('register', async (data) => {
    try {
      const newUser = new User({ id: data.id, pw: data.pw });
      await newUser.save();
      socket.emit('register result', { success: true, msg: '회원가입이 완료되었습니다!' });
    } catch (e) {
      socket.emit('register result', { success: false, msg: '이미 존재하는 아이디입니다.' });
    }
  });

  // 로그인
  socket.on('login', async (data) => {
    const user = await User.findOne({ id: data.id, pw: data.pw });
    if (user) {
      socket.emit('login result', { success: true, id: user.id, user: user });
    } else {
      socket.emit('login result', { success: false, msg: '아이디 또는 비밀번호가 틀립니다.' });
    }
  });

  // 친구 추가
  socket.on('add friend', async (data) => {
    const friend = await User.findOne({ id: data.friendId });
    if (friend && data.id !== data.friendId) {
      await User.findOneAndUpdate({ id: data.id }, { $addToSet: { friends: data.friendId } });
      const updatedUser = await User.findOne({ id: data.id });
      socket.emit('update profile result', { success: true, user: updatedUser });
      socket.emit('alert', `${data.friendId}님을 친구로 추가했습니다!`);
    } else {
      socket.emit('alert', '아이디를 찾을 수 없거나 본인입니다.');
    }
  });

  // 메시지 전송
  socket.on('chat message', (data) => {
    const now = new Date();
    data.time = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    io.to(data.room).emit('chat message', data);
  });

  socket.on('join room', (d) => socket.join(d.room));
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`서버가 ${PORT}번 포트에서 실행 중입니다.`));