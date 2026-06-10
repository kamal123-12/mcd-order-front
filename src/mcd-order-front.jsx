import React, { useState, useEffect } from 'react';

// ==========================================
// 4. モックモード定義
// ==========================================
const useMock = false; // true: 疑似動作(コンソール出力), false: 実際のAPI通信

// メニューデータ定義（画面タイトル「森田バーガー」用）
const MENU_DATA = [
  { id: 1, name: '森田クラシックバーガー', price: 480, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500', description: '肉厚パティと特製おろしソースの絶妙な組み合わせ。' },
  { id: 2, name: '森田チーズスペシャル', price: 540, image: 'https://images.unsplash.com/photo-1521305916504-4a1121188589?w=500', description: 'とろける濃厚チェダーチーズを2枚贅沢にサンド。' },
  { id: 3, name: 'てりやき森田バーガー', price: 500, image: 'https://images.unsplash.com/photo-1499746045961-37114166be55?w=500', description: 'コクのある特製甘辛てりやきソースが決め手。' },
  { id: 4, name: 'サクサクポテト(L)', price: 380, image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500', description: '外はカリッと、中はホクホクに仕上げた定番サイド。' },
  { id: 5, name: 'ジューシーナゲット(5P)', price: 320, image: 'https://images.unsplash.com/photo-1562967914-608f82629710?w=500', description: 'スパイスの効いた衣とジューシーなチキン。' },
  { id: 6, name: '森田特製バニラシェイク', price: 290, image: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500', description: '濃厚なミルクのコクが広がるひんやりスイーツ。' },
  { id: 7, name: 'コカ・コーラ(M)', price: 240, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500', description: 'バーガーの旨味を引き立てる王道の爽快炭酸ドリンク。' }
];

export default function McdOrderFront() {
  // ==========================================
  // 状態構成 (0:初期設定, 1:メニュー選択, 2:注文確認, 3:注文完了, 4:エラー)
  // ==========================================
  const [screenStep, setScreenStep] = useState(0);

  // 【共通システム要件】localStorage保存項目
  const [serverUrl, setServerUrl] = useState('');
  const [terminalNo, setTerminalNo] = useState('');

  // 注文管理・UI用ステート
  const [cart, setCart] = useState({}); // { "メニュー名": 数量 } 形式で重複禁止を担保
  const [currentPage, setCurrentPage] = useState(1);
  const [orderNo, setOrderNo] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [imageErrors, setImageErrors] = useState({}); // { id: true } 形式で画像エラーを管理

  const itemsPerPage = 3;

  // 各画面切り替え時の必須要件: window.scrollTo(0, 0)
  const changeScreen = (step) => {
    window.scrollTo(0, 0);
    setScreenStep(step);
  };

  // 初期起動時にlocalStorageから設定を復元
  useEffect(() => {
    const savedUrl = localStorage.getItem('serverUrl') || '';
    const savedTerminal = localStorage.getItem('terminalNo') || '';
    setServerUrl(savedUrl);
    setTerminalNo(savedTerminal);
    if (savedUrl && savedTerminal) {
      changeScreen(1); // 設定があればメニュー選択へ
    }
  }, []);

  // 【共通システム要件】URL末尾の「/」を除去する処理
  const sanitizeUrl = (url) => {
    let cleanUrl = url.trim();
    if (cleanUrl.endsWith('/')) {
      cleanUrl = cleanUrl.slice(0, -1);
    }
    return cleanUrl;
  };

  // 初期設定保存
  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (!serverUrl.trim() || !terminalNo.trim()) {
      alert('すべての項目を入力してください。');
      return;
    }
    const cleanUrl = sanitizeUrl(serverUrl);
    localStorage.setItem('serverUrl', cleanUrl);
    localStorage.setItem('terminalNo', terminalNo.trim());
    setServerUrl(cleanUrl);
    setTerminalNo(terminalNo.trim());
    changeScreen(1);
  };

  // カートの数量変更 (明細内の数量制限 1〜5)
  const updateQuantity = (menuName, delta) => {
    const currentQty = cart[menuName] || 0;
    const newQty = currentQty + delta;

    if (newQty <= 0) {
      const newCart = { ...cart };
      delete newCart[menuName];
      setCart(newCart);
    } else if (newQty > 5) {
      alert('同一メニューは一度に5点までしか注文できません。');
    } else {
      setCart({ ...cart, [menuName]: newQty });
    }
  };

  // カート内から電文用アイテム配列と合計金額を算出 (小計・合計の自動計算)
  const calculateTotals = () => {
    let totalAmount = 0;
    const items = Object.keys(cart).map((menuName) => {
      const menuInfo = MENU_DATA.find((m) => m.name === menuName);
      const unitPrice = menuInfo ? menuInfo.price : 0;
      const quantity = cart[menuName];
      const subtotal = unitPrice * quantity; // subtotal（単価×数量）の自動計算
      totalAmount += subtotal;
      return {
        menuName,
        unitPrice,
        quantity,
        subtotal
      };
    });
    return { items, totalAmount };
  };

  // 注文確定（API送信処理）
  const handleOrderSubmit = async () => {
    const { items, totalAmount } = calculateTotals();

    // --- バックエンド仕様に基づくフロント側入力チェック要件 ---
    if (!terminalNo) {
      setErrorMessage('端末番号(terminalNo)が設定されていません。');
      changeScreen(4);
      return;
    }
    if (items.length < 1 || items.length > 5) {
      alert('注文エラー: 注文できる明細数は1〜5件までです。');
      return;
    }
    if (totalAmount < 1) {
      alert('注文エラー: 合計金額が1円未満です。');
      return;
    }

    // 明細内の値チェック
    for (const item of items) {
      if (item.unitPrice < 1 || item.quantity < 1 || item.quantity > 5) {
        alert(`注文エラー: ${item.menuName} の数量または単価が不正です。`);
        return;
      }
    }

    // 仕様に完全準拠したフロント送信JSONの構築
    const payload = {
      messageType: 'ORDER_CONFIRM',
      terminalNo: terminalNo,
      totalAmount: totalAmount,
      items: items
    };

    const targetUrl = `${sanitizeUrl(serverUrl)}/api/orders`;

    if (useMock) {
      // ---- モックモードの処理 ----
      console.log('=== [MOCK MODE] API REQUEST ===');
      console.log('送信先URL:', targetUrl);
      console.log('HTTPメソッド: POST');
      console.log('送信JSON:\n', JSON.stringify(payload, null, 2));

      // 採番ルール MMDD-NNN 形式のダミー生成
      const today = new Date();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      const randomSeq = String(Math.floor(Math.random() * 900) + 1).padStart(3, '0');
      const dummyOrderNo = `${mm}${dd}-${randomSeq}`;

      setTimeout(() => {
        setOrderNo(dummyOrderNo);
        changeScreen(3); // 注文完了へ
      }, 800);

    } else {
      // ---- 本番 fetch 通信 ----
      try {
        const response = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error(`サーバーエラーが発生しました (Status: ${response.status})`);
        }

        const data = await response.json();
        if (data.result === 'OK' && data.orderNo) {
          setOrderNo(data.orderNo);
          changeScreen(3);
        } else {
          throw new Error(data.message || '注文が拒否されました。');
        }
      } catch (error) {
        setErrorMessage(error.message || '通信に失敗しました。ネットワーク状況を確認してください。');
        changeScreen(4);
      }
    }
  };

  // ページネーション計算
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentMenuItems = MENU_DATA.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(MENU_DATA.length / itemsPerPage);

  // 画像エラーハンドラ
  const handleImageError = (id) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const { items: cartItems, totalAmount: cartTotalAmount } = calculateTotals();

  return (
    <div style={styles.container}>
      {/* 画面ヘッダー */}
      <header style={styles.header}>
        <h1 style={styles.headerTitle}>🍔 森田バーガー 🍟</h1>
        {terminalNo && <div style={styles.terminalBadge}>端末No: {terminalNo}</div>}
      </header>

      {/* -----------------------------------------------------------------
          (0) 初期設定画面
         ----------------------------------------------------------------- */}
      {screenStep === 0 && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>システム接続設定</h2>
          <form onSubmit={handleSaveSettings} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>バックエンド接続先URL</label>
              <input
                type="text"
                placeholder="http://12.34.56.78:8080"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                style={styles.input}
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>端末番号 (terminalNo)</label>
              <input
                type="text"
                placeholder="TERM-01"
                value={terminalNo}
                onChange={(e) => setTerminalNo(e.target.value)}
                style={styles.input}
              />
            </div>
            <button type="submit" style={styles.btnPrimary}>設定を保存してメニューへ</button>
          </form>
        </div>
      )}

      {/* -----------------------------------------------------------------
          (1) メニュー選択画面
         ----------------------------------------------------------------- */}
      {screenStep === 1 && (
        <div style={{ paddingBottom: '120px' }}>
          <h2 style={styles.sectionTitle}>メニューをお選びください</h2>
          
          <div style={styles.menuGrid}>
            {currentMenuItems.map((item) => {
              const qty = cart[item.name] || 0;
              return (
                <div key={item.id} style={styles.menuCard}>
                  {imageErrors[item.id] ? (
                    <div style={styles.noImagePlaceholder}>画像なし</div>
                  ) : (
                    <img
                      src={item.image}
                      alt={item.name}
                      onError={() => handleImageError(item.id)}
                      style={styles.menuImage}
                    />
                  )}
                  <div style={styles.menuDetails}>
                    <h3 style={styles.menuName}>{item.name}</h3>
                    <p style={styles.menuDesc}>{item.description}</p>
                    <div style={styles.menuRowBottom}>
                      <span style={styles.menuPrice}>{item.price}円</span>
                      <div style={styles.counterGroup}>
                        <button onClick={() => updateQuantity(item.name, -1)} style={styles.btnCounter}>-</button>
                        <span style={styles.counterValue}>{qty}</span>
                        <button onClick={() => updateQuantity(item.name, 1)} style={styles.btnCounter}>+</button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ページネーションバー */}
          <div style={styles.paginationBar}>
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              style={{ ...styles.btnNav, opacity: currentPage === 1 ? 0.5 : 1 }}
            >
              ◀ 前へ
            </button>
            <span style={styles.pageIndicator}>{currentPage} / {totalPages} ページ</span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              style={{ ...styles.btnNav, opacity: currentPage === totalPages ? 0.5 : 1 }}
            >
              次へ ▶
            </button>
          </div>

          {/* 固定下部カートバー */}
          <div style={styles.footerCartBar}>
            <div style={styles.footerCartText}>
              選択中: <strong>{cartItems.length}</strong> 件 | 合計金額: <span style={styles.footerPrice}>{cartTotalAmount}円</span>
            </div>
            <button
              onClick={() => {
                if (cartItems.length === 0) {
                  alert('商品が選択されていません。数量を追加してください。');
                  return;
                }
                changeScreen(2);
              }}
              style={styles.btnOrderConfirm}
            >
              注文確認画面へ 🛒
            </button>
          </div>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <button onClick={() => changeScreen(0)} style={styles.btnSecondarySmall}>⚙️ 接続設定の再変更</button>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------------
          (2) 注文確認画面
         ----------------------------------------------------------------- */}
      {screenStep === 2 && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>ご注文内容のご確認</h2>
          
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeadRow}>
                  <th style={styles.tableTh}>商品名</th>
                  <th style={styles.tableTh}>単価</th>
                  <th style={styles.tableTh}>数量</th>
                  <th style={styles.tableTh}>小計</th>
                </tr>
              </thead>
              <tbody>
                {cartItems.map((item, idx) => (
                  <tr key={idx} style={styles.tableBodyRow}>
                    <td style={styles.tableTd}>{item.menuName}</td>
                    <td style={styles.tableTd}>{item.unitPrice}円</td>
                    <td style={styles.tableTd}>{item.quantity}</td>
                    <td style={styles.tableTd}><strong>{item.subtotal}円</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={styles.finalTotalBox}>
            ご注文合計: <span style={styles.finalTotalPrice}>{cartTotalAmount} 円</span>
          </div>

          <div style={styles.flexRowBetween}>
            <button onClick={() => changeScreen(1)} style={styles.btnSecondary}>← メニューに戻る</button>
            <button onClick={handleOrderSubmit} style={styles.btnAction}>⭐⭐ 注文を確定する ⭐⭐</button>
          </div>
        </div>
      )}

      {/* -----------------------------------------------------------------
          (3) 注文完了画面
         ----------------------------------------------------------------- */}
      {screenStep === 3 && (
        <div style={{ ...styles.card, textAlign: 'center' }}>
          <div style={styles.successIcon}>🎉</div>
          <h2 style={{ ...styles.sectionTitle, color: '#2e7d32' }}>ご注文を受け付けました</h2>
          <p style={{ fontSize: '1.3rem', margin: '20px 0' }}>厨房で調理を開始します。掲示板にお手元の番号が表示されるまでお待ちください。</p>
          
          <div style={styles.orderNoContainer}>
            <div style={styles.orderNoLabel}>お客様の注文番号</div>
            <div style={styles.orderNoValue}>{orderNo}</div>
          </div>

          <button
            onClick={() => {
              setCart({});
              setCurrentPage(1);
              changeScreen(1);
            }}
            style={styles.btnPrimary}
          >
            続けて注文する
          </button>
        </div>
      )}

      {/* -----------------------------------------------------------------
          (4) エラー画面
         ----------------------------------------------------------------- */}
      {screenStep === 4 && (
        <div style={{ ...styles.card, textAlign: 'center', borderColor: '#da291c' }}>
          <div style={styles.errorIcon}>⚠️</div>
          <h2 style={{ ...styles.sectionTitle, color: '#da291c' }}>エラーが発生しました</h2>
          <div style={styles.errorMessageBox}>{errorMessage}</div>
          <button onClick={() => changeScreen(0)} style={styles.btnPrimary}>初期設定画面からやり直す</button>
        </div>
      )}
    </div>
  );
}

// ==========================================
// インラインスタイル定義 (大判・シンプル・マクドナルド風配色ベース)
// ==========================================
const styles = {
  container: {
    backgroundColor: '#f4f4f4',
    minHeight: '100vh',
    margin: 0,
    padding: 0,
    boxSizing: 'border-box'
  },
  header: {
    backgroundColor: '#da291c', // マクドナルドレッド
    padding: '20px',
    textAlign: 'center',
    color: '#ffc72c',           // マクドナルドイエロー
    position: 'relative',
    boxShadow: '0 4px 8px rgba(0,0,0,0.2)'
  },
  headerTitle: {
    margin: 0,
    fontSize: '2.5rem',
    fontWeight: 'bold',
    letterSpacing: '2px'
  },
  terminalBadge: {
    position: 'absolute',
    bottom: '8px',
    right: '15px',
    backgroundColor: '#fff',
    color: '#333',
    padding: '4px 12px',
    borderRadius: '15px',
    fontSize: '1rem',
    fontWeight: 'bold',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
  },
  sectionTitle: {
    fontSize: '2rem',
    fontWeight: 'bold',
    textAlign: 'center',
    margin: '30px 0 20px 0',
    color: '#111'
  },
  card: {
    backgroundColor: '#fff',
    maxWidth: '800px',
    margin: '40px auto',
    padding: '35px',
    borderRadius: '16px',
    boxShadow: '0 6px 16px rgba(0,0,0,0.1)',
    borderTop: '10px solid #ffc72c',
    boxSizing: 'border-box'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '25px'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  label: {
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'left'
  },
  input: {
    padding: '15px',
    fontSize: '1.3rem',
    borderRadius: '8px',
    border: '3px solid #ccc',
    outline: 'none',
    boxSizing: 'border-box'
  },
  menuGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '25px',
    maxWidth: '800px',
    margin: '0 auto',
    padding: '0 20px',
    boxSizing: 'border-box'
  },
  menuCard: {
    display: 'flex',
    backgroundColor: '#fff',
    borderRadius: '12px',
    boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
    overflow: 'hidden',
    border: '1px solid #ddd'
  },
  menuImage: {
    width: '200px',
    height: '160px',
    objectFit: 'cover',
    flexShrink: 0
  },
  noImagePlaceholder: {
    width: '200px',
    height: '160px',
    backgroundColor: '#e0e0e0',
    color: '#777',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.4rem',
    fontWeight: 'bold',
    flexShrink: 0
  },
  menuDetails: {
    padding: '20px',
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  },
  menuName: {
    margin: '0 0 5px 0',
    fontSize: '1.6rem',
    fontWeight: 'bold',
    color: '#111'
  },
  menuDesc: {
    margin: '0 0 10px 0',
    fontSize: '1.05rem',
    color: '#666',
    lineHeight: '1.4'
  },
  menuRowBottom: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  menuPrice: {
    fontSize: '1.6rem',
    fontWeight: 'bold',
    color: '#da291c'
  },
  counterGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px'
  },
  btnCounter: {
    backgroundColor: '#ffc72c',
    border: 'none',
    width: '45px',
    height: '45px',
    borderRadius: '50%',
    fontSize: '1.8rem',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 3px 6px rgba(0,0,0,0.15)'
  },
  counterValue: {
    fontSize: '1.6rem',
    fontWeight: 'bold',
    minWidth: '30px',
    textAlign: 'center'
  },
  paginationBar: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '30px',
    margin: '40px 0 20px 0'
  },
  btnNav: {
    backgroundColor: '#333',
    color: '#fff',
    border: 'none',
    padding: '12px 25px',
    fontSize: '1.2rem',
    fontWeight: 'bold',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  pageIndicator: {
    fontSize: '1.4rem',
    fontWeight: 'bold'
  },
  footerCartBar: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTop: '4px solid #ffc72c',
    padding: '20px 40px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 -6px 15px rgba(0,0,0,0.15)',
    zIndex: 1000
  },
  footerCartText: {
    fontSize: '1.5rem',
    color: '#333'
  },
  footerPrice: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#da291c'
  },
  btnOrderConfirm: {
    backgroundColor: '#da291c',
    color: '#fff',
    border: 'none',
    padding: '15px 35px',
    fontSize: '1.5rem',
    fontWeight: 'bold',
    borderRadius: '30px',
    cursor: 'pointer',
    boxShadow: '0 4px 8px rgba(0,0,0,0.2)',
    transition: '0.2s'
  },
  btnPrimary: {
    backgroundColor: '#da291c',
    color: '#fff',
    border: 'none',
    padding: '16px 32px',
    fontSize: '1.4rem',
    fontWeight: 'bold',
    borderRadius: '8px',
    cursor: 'pointer',
    boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
  },
  btnSecondary: {
    backgroundColor: '#666',
    color: '#fff',
    border: 'none',
    padding: '16px 32px',
    fontSize: '1.3rem',
    fontWeight: 'bold',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  btnSecondarySmall: {
    backgroundColor: '#f4f4f4',
    color: '#555',
    border: '1px solid #ccc',
    padding: '8px 16px',
    fontSize: '1rem',
    borderRadius: '6px',
    cursor: 'pointer'
  },
  btnAction: {
    backgroundColor: '#ffc72c',
    color: '#111',
    border: 'none',
    padding: '16px 36px',
    fontSize: '1.5rem',
    fontWeight: 'bold',
    borderRadius: '8px',
    cursor: 'pointer',
    boxShadow: '0 4px 8px rgba(0,0,0,0.2)'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    margin: '20px 0',
    fontSize: '1.2rem'
  },
  tableHeadRow: {
    backgroundColor: '#f8f8f8',
    borderBottom: '3px solid #ddd'
  },
  tableTh: {
    padding: '15px',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  tableBodyRow: {
    borderBottom: '1px solid #eee'
  },
  tableTd: {
    padding: '15px',
    textAlign: 'center'
  },
  finalTotalBox: {
    textAlign: 'right',
    fontSize: '1.8rem',
    fontWeight: 'bold',
    margin: '30px 0',
    padding: '20px',
    backgroundColor: '#fffde7',
    border: '2px solid #ffe082',
    borderRadius: '8px'
  },
  finalTotalPrice: {
    color: '#da291c',
    fontSize: '2.4rem',
    marginLeft: '10px'
  },
  flexRowBetween: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '20px'
  },
  successIcon: {
    fontSize: '5rem',
    margin: '20px 0 10px 0'
  },
  orderNoContainer: {
    backgroundColor: '#111',
    color: '#ffc72c',
    padding: '25px',
    borderRadius: '12px',
    maxWidth: '350px',
    margin: '30px auto',
    boxShadow: '0 6px 12px rgba(0,0,0,0.3)'
  },
  orderNoLabel: {
    fontSize: '1.3rem',
    color: '#aaa',
    marginBottom: '10px'
  },
  orderNoValue: {
    fontSize: '3.2rem',
    fontWeight: 'bold',
    letterSpacing: '3px'
  },
  errorIcon: {
    fontSize: '5rem',
    color: '#da291c',
    margin: '20px 0 10px 0'
  },
  errorMessageBox: {
    backgroundColor: '#fbe9e7',
    color: '#c62828',
    padding: '20px',
    borderRadius: '8px',
    fontSize: '1.2rem',
    margin: '20px 0 30px 0',
    border: '1px solid #ffccbc',
    lineHeight: '1.5'
  }
};