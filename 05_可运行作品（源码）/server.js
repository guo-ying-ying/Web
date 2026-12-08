const express = require('express');
const bcrypt = require('bcrypt');
const session = require('express-session');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const port = 3000;

// 数据文件路径
const DATA_DIR = './data';
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const FAVORITES_FILE = path.join(DATA_DIR, 'favorites.json');
const RESERVATIONS_FILE = path.join(DATA_DIR, 'reservations.json');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');
const ADDRESSES_FILE = path.join(DATA_DIR, 'addresses.json');

// 初始化数据文件
function initDataFile(filePath, defaultValue) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
  }
}

initDataFile(USERS_FILE, []);
initDataFile(ORDERS_FILE, []);
initDataFile(FAVORITES_FILE, []);
initDataFile(RESERVATIONS_FILE, []);
initDataFile(REVIEWS_FILE, []);
initDataFile(ADDRESSES_FILE, []);

// 读取数据
function readData(filePath) {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取数据失败:', error);
    return [];
  }
}

// 写入数据
function writeData(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('写入数据失败:', error);
    return false;
  }
}

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'restaurant_secret_key_2026',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// 静态文件服务
app.use(express.static('.'));

// 注册接口
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) {
    return res.json({ success: false, message: '请填写必填字段' });
  }
  
  try {
    const users = readData(USERS_FILE);
    
    if (users.some(u => u.username === username)) {
      return res.json({ success: false, message: '用户名已存在' });
    }
    
    if (users.some(u => u.email === email)) {
      return res.json({ success: false, message: '邮箱已被注册' });
    }
    
    if (password.length < 6) {
      return res.json({ success: false, message: '密码长度至少6位' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const newUser = {
      id: Date.now(),
      username,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    
    if (writeData(USERS_FILE, users)) {
      res.json({ success: true, message: '注册成功' });
    } else {
      res.json({ success: false, message: '注册失败' });
    }
    
  } catch (error) {
    console.error('注册错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 登录接口
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.json({ success: false, message: '请填写用户名和密码' });
  }
  
  try {
    const users = readData(USERS_FILE);
    const user = users.find(u => u.username === username);
    
    if (!user) {
      return res.json({ success: false, message: '用户名或密码错误' });
    }
    
    const isMatch = await bcrypt.compare(password, user.password);
    
    if (!isMatch) {
      return res.json({ success: false, message: '用户名或密码错误' });
    }
    
    req.session.userId = user.id;
    req.session.username = user.username;
    
    res.json({ 
      success: true, 
      message: '登录成功',
      user: { id: user.id, username: user.username, email: user.email }
    });
    
  } catch (error) {
    console.error('登录错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 检查登录状态
app.get('/api/check-login', (req, res) => {
  if (req.session.userId) {
    res.json({ 
      loggedIn: true, 
      user: { id: req.session.userId, username: req.session.username }
    });
  } else {
    res.json({ loggedIn: false });
  }
});

// 登出
app.get('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.json({ success: false, message: '登出失败' });
    }
    res.json({ success: true, message: '已登出' });
  });
});

// 创建订单
app.post('/api/order', (req, res) => {
  const { items, total, contactName, contactPhone, note, addressId } = req.body;
  const userId = req.session.userId || null;
  
  if (!items || !total || !contactName || !contactPhone) {
    return res.json({ success: false, message: '订单信息不完整' });
  }
  
  try {
    const orders = readData(ORDERS_FILE);
    const addresses = readData(ADDRESSES_FILE);
    let deliveryAddress = '';
    
    if (addressId) {
      const addr = addresses.find(a => a.id === parseInt(addressId));
      if (addr) {
        deliveryAddress = `${addr.province}${addr.city}${addr.district}${addr.detail}`;
      }
    }
    
    const newOrder = {
      id: Date.now(),
      userId,
      items,
      total,
      contactName,
      contactPhone,
      deliveryAddress,
      note: note || '',
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    orders.push(newOrder);
    
    if (writeData(ORDERS_FILE, orders)) {
      res.json({ success: true, message: '下单成功', orderId: newOrder.id });
    } else {
      res.json({ success: false, message: '创建订单失败' });
    }
    
  } catch (error) {
    console.error('创建订单错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 获取用户订单历史
app.get('/api/orders', (req, res) => {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    const orders = readData(ORDERS_FILE);
    const userOrders = orders.filter(o => o.userId === userId).sort((a, b) => b.id - a.id);
    res.json({ success: true, orders: userOrders });
  } catch (error) {
    console.error('获取订单错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 确认完成订单
app.post('/api/complete-order', (req, res) => {
  const { orderId } = req.body;
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  if (!orderId) {
    return res.json({ success: false, message: '订单ID不能为空' });
  }
  
  try {
    const orders = readData(ORDERS_FILE);
    const orderIndex = orders.findIndex(o => o.id == orderId && o.userId == userId);
    
    if (orderIndex === -1) {
      return res.json({ success: false, message: '订单不存在' });
    }
    
    orders[orderIndex].status = 'completed';
    writeData(ORDERS_FILE, orders);
    
    res.json({ success: true, message: '订单已完成' });
  } catch (error) {
    console.error('完成订单错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 添加收藏
app.post('/api/favorites', (req, res) => {
  const { itemId, itemName, itemPrice, itemImage } = req.body;
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  if (!itemId || !itemName) {
    return res.json({ success: false, message: '收藏信息不完整' });
  }
  
  try {
    const favorites = readData(FAVORITES_FILE);
    
    if (favorites.some(f => f.userId === userId && f.itemId === itemId)) {
      return res.json({ success: false, message: '该菜品已在收藏夹中' });
    }
    
    const newFavorite = {
      id: Date.now(),
      userId,
      itemId,
      itemName,
      itemPrice,
      itemImage,
      createdAt: new Date().toISOString()
    };
    
    favorites.push(newFavorite);
    
    if (writeData(FAVORITES_FILE, favorites)) {
      res.json({ success: true, message: '收藏成功' });
    } else {
      res.json({ success: false, message: '收藏失败' });
    }
  } catch (error) {
    console.error('收藏错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 获取用户收藏
app.get('/api/favorites', (req, res) => {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    const favorites = readData(FAVORITES_FILE);
    const userFavorites = favorites.filter(f => f.userId === userId);
    res.json({ success: true, favorites: userFavorites });
  } catch (error) {
    console.error('获取收藏错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 删除收藏
app.delete('/api/favorites/:id', (req, res) => {
  const userId = req.session.userId;
  const favoriteId = parseInt(req.params.id);
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    let favorites = readData(FAVORITES_FILE);
    const favorite = favorites.find(f => f.id === favoriteId && f.userId === userId);
    
    if (!favorite) {
      return res.json({ success: false, message: '收藏不存在' });
    }
    
    favorites = favorites.filter(f => f.id !== favoriteId);
    
    if (writeData(FAVORITES_FILE, favorites)) {
      res.json({ success: true, message: '已取消收藏' });
    } else {
      res.json({ success: false, message: '取消收藏失败' });
    }
  } catch (error) {
    console.error('删除收藏错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 创建订座预约
app.post('/api/reservations', (req, res) => {
  const { name, phone, date, time, guestCount, shopId, shopName, note } = req.body;
  const userId = req.session.userId || null;
  
  if (!name || !phone || !date || !time || !guestCount) {
    return res.json({ success: false, message: '请填写完整的预约信息' });
  }
  
  try {
    const reservations = readData(RESERVATIONS_FILE);
    
    const newReservation = {
      id: Date.now(),
      userId,
      name,
      phone,
      date,
      time,
      guestCount: parseInt(guestCount),
      shopId: shopId || '',
      shopName: shopName || '',
      note: note || '',
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    reservations.push(newReservation);
    
    if (writeData(RESERVATIONS_FILE, reservations)) {
      res.json({ success: true, message: '预约成功', reservationId: newReservation.id });
    } else {
      res.json({ success: false, message: '预约失败' });
    }
  } catch (error) {
    console.error('预约错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 获取用户预约
app.get('/api/reservations', (req, res) => {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    const reservations = readData(RESERVATIONS_FILE);
    const userReservations = reservations.filter(r => r.userId === userId).sort((a, b) => b.id - a.id);
    res.json({ success: true, reservations: userReservations });
  } catch (error) {
    console.error('获取预约错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 添加餐品评价
app.post('/api/reviews', (req, res) => {
  const { orderId, itemId, itemName, rating, comment } = req.body;
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  if (!itemId || !rating) {
    return res.json({ success: false, message: '评价信息不完整' });
  }
  
  try {
    const reviews = readData(REVIEWS_FILE);
    
    const newReview = {
      id: Date.now(),
      userId,
      username: req.session.username,
      orderId: orderId || '',
      itemId,
      itemName: itemName || '',
      rating: parseInt(rating),
      comment: comment || '',
      createdAt: new Date().toISOString()
    };
    
    reviews.push(newReview);
    
    if (writeData(REVIEWS_FILE, reviews)) {
      res.json({ success: true, message: '评价成功' });
    } else {
      res.json({ success: false, message: '评价失败' });
    }
  } catch (error) {
    console.error('评价错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 获取餐品评价
app.get('/api/reviews', (req, res) => {
  const { itemId } = req.query;
  
  try {
    const reviews = readData(REVIEWS_FILE);
    let itemReviews = reviews;
    
    if (itemId) {
      itemReviews = reviews.filter(r => r.itemId === itemId);
    }
    
    const avgRating = itemReviews.length > 0 
      ? (itemReviews.reduce((sum, r) => sum + r.rating, 0) / itemReviews.length).toFixed(1) 
      : 0;
    
    res.json({ 
      success: true, 
      reviews: itemReviews.sort((a, b) => b.id - a.id),
      averageRating: parseFloat(avgRating),
      totalCount: itemReviews.length
    });
  } catch (error) {
    console.error('获取评价错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 获取用户收货地址
app.get('/api/addresses', (req, res) => {
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    const addresses = readData(ADDRESSES_FILE);
    const userAddresses = addresses.filter(a => a.userId === userId);
    res.json({ success: true, addresses: userAddresses });
  } catch (error) {
    console.error('获取地址错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 添加收货地址
app.post('/api/addresses', (req, res) => {
  const { province, city, district, detail, contactName, contactPhone, isDefault } = req.body;
  const userId = req.session.userId;
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  if (!province || !city || !detail || !contactName || !contactPhone) {
    return res.json({ success: false, message: '请填写完整的地址信息' });
  }
  
  try {
    let addresses = readData(ADDRESSES_FILE);
    
    if (isDefault) {
      addresses = addresses.map(a => {
        if (a.userId === userId) a.isDefault = false;
        return a;
      });
    }
    
    const newAddress = {
      id: Date.now(),
      userId,
      province,
      city,
      district: district || '',
      detail,
      contactName,
      contactPhone,
      isDefault: isDefault || false,
      createdAt: new Date().toISOString()
    };
    
    addresses.push(newAddress);
    
    if (writeData(ADDRESSES_FILE, addresses)) {
      res.json({ success: true, message: '地址添加成功' });
    } else {
      res.json({ success: false, message: '地址添加失败' });
    }
  } catch (error) {
    console.error('添加地址错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

// 删除收货地址
app.delete('/api/addresses/:id', (req, res) => {
  const userId = req.session.userId;
  const addressId = parseInt(req.params.id);
  
  if (!userId) {
    return res.json({ success: false, message: '请先登录' });
  }
  
  try {
    let addresses = readData(ADDRESSES_FILE);
    const address = addresses.find(a => a.id === addressId && a.userId === userId);
    
    if (!address) {
      return res.json({ success: false, message: '地址不存在' });
    }
    
    addresses = addresses.filter(a => a.id !== addressId);
    
    if (writeData(ADDRESSES_FILE, addresses)) {
      res.json({ success: true, message: '地址已删除' });
    } else {
      res.json({ success: false, message: '删除失败' });
    }
  } catch (error) {
    console.error('删除地址错误:', error);
    res.json({ success: false, message: '服务器错误' });
  }
});

app.listen(port, () => {
  console.log(`服务器运行在 http://localhost:${port}`);
});