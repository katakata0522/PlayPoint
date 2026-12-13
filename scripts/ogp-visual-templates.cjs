'use strict';

// Visual cards for the 28 custom OGP designs
const VISUAL_CARDS = {
  'play-credit-rate-change-2027': `
    <div style="text-align:center;width:100%;padding:25px 12px;border:2px solid #63dbc8;border-radius:14px">
      <div style="font-size:18px;color:#63dbc8">対象となる交換先</div>
      <strong style="display:block;font-size:30px;color:#fff;margin:14px 0">150pt ＝ 100円分</strong>
      <div style="font-size:17px;color:#e2e8f0">交換後のクレジットは1年間有効</div>
    </div>
  `,
  'play-points-new-best-use-2027': `
    <div style="text-align:center;width:100%;padding:25px 12px;border:2px solid #a5b4fc;border-radius:14px">
      <div style="font-size:18px;color:#a5b4fc">1ポイントで使える金額</div>
      <strong style="display:block;font-size:30px;color:#fff;margin:14px 0">割引額 ÷ 必要pt</strong>
      <div style="font-size:17px;color:#e2e8f0">予定している買い物で比べる</div>
    </div>
  `,
  'december-rank-maintenance-checklist-2026': `
    <div style="text-align:center;width:100%;padding:25px 12px;border:2px solid #80d5eb;border-radius:14px">
      <div style="font-size:18px;color:#80d5eb">日本の年間判定ポイント</div>
      <strong style="display:block;font-size:30px;color:#fff;margin:14px 0">プラチナ 4,000pt</strong>
      <div style="font-size:17px;color:#e2e8f0">ダイヤモンド 15,000pt</div>
    </div>
  `,
  'fgo-new-year-2027-lucky-bag-play-points': `
    <div style="text-align:center;width:100%;padding:25px 12px;border:2px solid #f8b4bd;border-radius:14px">
      <div style="font-size:18px;color:#f8b4bd">2026年のお正月福袋</div>
      <strong style="display:block;font-size:30px;color:#fff;margin:14px 0">有償聖晶石 15個</strong>
      <div style="font-size:17px;color:#e2e8f0">おまけの無償石は別に数える</div>
    </div>
  `,
  'pc-redeem': `
    <div style="width:100%;display:flex;flex-direction:column;gap:20px;text-align:center;">
      <div style="padding:22px 12px;border:2px solid #38bdf8;border-radius:16px;background:#11364a;">
        <div style="font-size:24px;font-weight:900;color:#fff;">ブラウザ</div>
        <div style="font-size:18px;line-height:1.7;color:#bae6fd;">Play Points → 使う</div>
      </div>
      <div style="padding:22px 12px;border:2px solid #5ee0c4;border-radius:16px;background:#153632;">
        <div style="font-size:22px;font-weight:900;color:#fff;">PC版 Play Games</div>
        <div style="font-size:17px;line-height:1.7;color:#b5efe1;">対応PCゲームのアイテム</div>
      </div>
    </div>
  `,
  'bluearchive-monthly-compare': `
    <div style="display:flex; flex-direction:column; gap:14px; width:100%; text-align:center;">
      <div style="background:rgba(56,189,248,.18);border:1.5px solid rgba(56,189,248,.5);border-radius:14px;padding:15px;">
        <div style="font-size:20px;color:#fff;font-weight:900;">マンスリー</div>
        <div style="font-size:15px;color:#bae6fd;font-weight:700;">AP軽減を重視するなら</div>
      </div>
      <div style="background:rgba(16,185,129,.14);border:1.5px solid rgba(16,185,129,.4);border-radius:14px;padding:15px;">
        <div style="font-size:20px;color:#fff;font-weight:900;">マンスリー（ハーフ）</div>
        <div style="font-size:15px;color:#a7f3d0;font-weight:700;">価格や受取内容を比べる</div>
      </div>
    </div>
  `,
  'gold-platinum-compare': `
    <div style="display:flex; flex-direction:column; gap:14px; width:100%; text-align:center;">
      <div style="background:rgba(245,158,11,.16);border:1.5px solid rgba(245,158,11,.45);border-radius:14px;padding:16px;">
        <div style="font-size:16px;color:#fde68a;font-weight:700;">ゴールド</div>
        <div style="font-size:23px;color:#fff;font-weight:900;">100円につき1.5ポイント</div>
      </div>
      <div style="background:rgba(56,189,248,.14);border:1.5px solid rgba(56,189,248,.4);border-radius:14px;padding:16px;">
        <div style="font-size:16px;color:#bae6fd;font-weight:700;">プラチナ</div>
        <div style="font-size:23px;color:#fff;font-weight:900;">100円につき1.75ポイント</div>
      </div>
      <div style="font-size:14px;color:#cbd5e1;">対象購入の通常獲得率（税抜）</div>
    </div>
  `,
  'points-day': `
    <div style="display:flex; flex-direction:column; gap:14px; width:100%; text-align:center;">
      <div style="background:rgba(16,185,129,.18);border:1.5px solid rgba(16,185,129,.5);border-radius:14px;padding:18px;">
        <div style="font-size:16px;color:#a7f3d0;font-weight:700;">過去の開催例</div>
        <div style="font-size:26px;color:#fff;font-weight:900;">最大7倍の案内</div>
      </div>
      <div style="background:rgba(56,189,248,.14);border:1.5px solid rgba(56,189,248,.4);border-radius:14px;padding:18px;">
        <div style="font-size:16px;color:#bae6fd;font-weight:700;">今の条件</div>
        <div style="font-size:21px;color:#fff;font-weight:900;">自分の画面で確認</div>
      </div>
    </div>
  `,
  'spending-history': `
    <div style="width:100%;padding:24px;border:2px solid #5ee0c4;border-radius:18px;background:#153632;color:#fff;text-align:left;">
      <div style="font-size:24px;font-weight:800;margin-bottom:20px;">購入先から確認</div>
      <div style="font-size:19px;line-height:1.8;border-top:1px solid #47776e;padding-top:14px;">Google Play<br><strong>今月の支出・注文</strong></div>
      <div style="font-size:19px;line-height:1.8;border-top:1px solid #47776e;margin-top:14px;padding-top:14px;">公式Webストア<br><strong>購入先の履歴</strong></div>
    </div>
  `,
  'diamond-valley': `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; width: 100%;">
      <div style="position: relative; width: 120px; height: 120px; display: flex; align-items: center; justify-content: center;">
        <div style="position: absolute; inset: 0; background: radial-gradient(circle, rgba(129, 140, 248, 0.4) 0%, transparent 70%); border-radius: 50%;"></div>
        <svg width="100" height="100" viewBox="0 0 24 24" fill="none">
          <polygon points="6 3 18 3 22 9 12 22 2 9 6 3" stroke="#a5b4fc" stroke-width="1.8" fill="rgba(129, 140, 248, 0.25)"></polygon>
          <polyline points="2 9 12 22 22 9" stroke="#818cf8" stroke-width="1.8"></polyline>
          <line x1="12" y1="3" x2="12" y2="22" stroke="#c7d2fe" stroke-width="1.5"></line>
          <line x1="6" y1="3" x2="12" y2="9" stroke="#c7d2fe" stroke-width="1.5"></line>
          <line x1="18" y1="3" x2="12" y2="9" stroke="#c7d2fe" stroke-width="1.5"></line>
        </svg>
      </div>
      <div style="background: linear-gradient(135deg, rgba(129, 140, 248, 0.2) 0%, rgba(99, 102, 241, 0.1) 100%); border: 1.5px solid rgba(129, 140, 248, 0.5); border-radius: 12px; padding: 10px 24px; text-align: center;">
        <div style="font-size: 14px; color: #c7d2fe; font-weight: 700; letter-spacing: 1px;">GOOGLE PLAY EVENT</div>
        <div style="font-size: 22px; font-weight: 900; color: #ffffff; margin-top: 2px;">DIAMOND VALLEY</div>
      </div>
    </div>
  `,

  'monst-packs': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%;">
      <div style="display: flex; gap: 10px; width: 100%;">
        <div style="flex: 1; background: rgba(245, 158, 11, 0.15); border: 1.5px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 10px; text-align: center;">
          <div style="font-size: 13px; color: #fcd34d; font-weight: 700;">初購入パック</div>
          <div style="font-size: 20px; font-weight: 800; color: #ffffff; margin-top: 2px;">コスパ <span style="color: #fbbf24;">S</span></div>
        </div>
        <div style="flex: 1; background: rgba(56, 189, 248, 0.15); border: 1.5px solid rgba(56, 189, 248, 0.4); border-radius: 12px; padding: 10px; text-align: center;">
          <div style="font-size: 13px; color: #7dd3fc; font-weight: 700;">月間パック</div>
          <div style="font-size: 20px; font-weight: 800; color: #ffffff; margin-top: 2px;">コスパ <span style="color: #38bdf8;">A+</span></div>
        </div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.15); border: 1.5px solid rgba(16, 185, 129, 0.4); border-radius: 12px; padding: 12px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #6ee7b7; font-weight: 700;">Playポイント最大還元</div>
        <div style="font-size: 20px; font-weight: 900; color: #ffffff; margin-top: 2px;">実質オーブ単価を最小化</div>
      </div>
    </div>
  `,

  'monst-vs': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: rgba(56, 189, 248, 0.15); border: 1.5px solid rgba(56, 189, 248, 0.4); border-radius: 14px; padding: 12px 18px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #94a3b8; font-weight: 600;">公式 Webショップ</div>
        <div style="font-size: 22px; font-weight: 900; color: #f8fafc; margin-top: 2px;">通常190個・月イチ200個</div>
      </div>
      <div style="font-size: 18px; font-weight: 900; color: #f59e0b; background: rgba(245, 158, 11, 0.15); padding: 2px 16px; border-radius: 9999px; border: 1px solid #f59e0b55;">VS</div>
      <div style="background: rgba(16, 185, 129, 0.15); border: 1.5px solid rgba(16, 185, 129, 0.4); border-radius: 14px; padding: 12px 18px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #94a3b8; font-weight: 600;">Google Play (アプリ内)</div>
        <div style="font-size: 19px; font-weight: 900; color: #f8fafc; margin-top: 2px;">現在の個数は要確認</div>
      </div>
    </div>
  `,

  'calendar': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(16, 185, 129, 0.15); border: 1.5px solid rgba(16, 185, 129, 0.4); border-radius: 12px; padding: 10px 16px;">
        <span style="font-size: 15px; color: #a7f3d0; font-weight: 700;">月初</span>
        <span style="font-size: 18px; color: #ffffff; font-weight: 900;">増量案内を確認</span>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(56, 189, 248, 0.15); border: 1.5px solid rgba(56, 189, 248, 0.4); border-radius: 12px; padding: 10px 16px;">
        <span style="font-size: 15px; color: #bae6fd; font-weight: 700;">毎週金曜</span>
        <span style="font-size: 18px; color: #ffffff; font-weight: 900;">ウィークリーリワード</span>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(245, 158, 11, 0.15); border: 1.5px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 10px 16px;">
        <span style="font-size: 15px; color: #fde68a; font-weight: 700;">月末・年末</span>
        <span style="font-size: 18px; color: #ffffff; font-weight: 900;">失効対策・ランク判定</span>
      </div>
    </div>
  `,

  'quests': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="display: flex; align-items: center; gap: 12px; background: rgba(6, 182, 212, 0.15); border: 1.5px solid rgba(6, 182, 212, 0.4); border-radius: 14px; padding: 14px 20px; width: 100%;">
        <div style="background: #06b6d4; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; font-size: 20px;">✓</div>
        <div>
          <div style="font-size: 13px; color: #a5f3fc; font-weight: 600;">条件達成で即付与</div>
          <div style="font-size: 20px; font-weight: 900; color: #ffffff;">特別ボーナスポイント</div>
        </div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 12px; width: 100%; text-align: center;">
        <div style="font-size: 15px; color: #e2e8f0; font-weight: 700;">購入前に「開始」ボタンが必須！</div>
      </div>
    </div>
  `,

  'multiplier-stacking': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%;">
        <div style="background: rgba(139, 92, 246, 0.2); border: 1.5px solid rgba(139, 92, 246, 0.5); border-radius: 12px; padding: 12px; text-align: center; flex: 1;">
          <div style="font-size: 12px; color: #ddd6fe; font-weight: 600;">ランク基本</div>
          <div style="font-size: 20px; font-weight: 900; color: #ffffff;">1〜2pt / 100円</div>
        </div>
        <div style="font-size: 18px; font-weight: 900; color: #a78bfa;">比較</div>
        <div style="background: rgba(245, 158, 11, 0.2); border: 1.5px solid rgba(245, 158, 11, 0.5); border-radius: 12px; padding: 12px; text-align: center; flex: 1;">
          <div style="font-size: 12px; color: #fde68a; font-weight: 600;">増量枠</div>
          <div style="font-size: 22px; font-weight: 900; color: #ffffff;">表示された率</div>
        </div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.2); border: 1.5px solid rgba(16, 185, 129, 0.5); border-radius: 14px; padding: 12px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #a7f3d0; font-weight: 700;">計算ルール</div>
        <div style="font-size: 20px; font-weight: 900; color: #ffffff; margin-top: 2px;">足さずに高い方を適用</div>
      </div>
    </div>
  `,

  'tgs-vip': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%;">
      <div style="background: linear-gradient(135deg, rgba(236, 72, 153, 0.2) 0%, rgba(168, 85, 247, 0.2) 100%); border: 1.5px solid rgba(236, 72, 153, 0.5); border-radius: 14px; padding: 16px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #fbcfe8; font-weight: 800; letter-spacing: 1px;">TOKYO GAME SHOW 2026</div>
        <div style="font-size: 26px; font-weight: 900; color: #ffffff; margin-top: 4px;">VIP LOUNGE PASS</div>
      </div>
      <div style="display: flex; gap: 8px; width: 100%;">
        <div style="flex: 1; background: rgba(255,255,255,0.06); border-radius: 10px; padding: 8px; text-align: center; font-size: 14px; color: #e2e8f0; font-weight: 700;">限定グッズ</div>
        <div style="flex: 1; background: rgba(255,255,255,0.06); border-radius: 10px; padding: 8px; text-align: center; font-size: 14px; color: #e2e8f0; font-weight: 700;">ダイヤモンド特典</div>
      </div>
    </div>
  `,

  'promo-missing': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(249, 115, 22, 0.15); border: 1.5px solid rgba(249, 115, 22, 0.4); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #fed7aa; font-weight: 600;">原因 1</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">対象ユーザー限定（ターゲット配信）</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 600;">原因 2</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">複数アカウントの切り替えミス</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 600;">原因 3</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">アプリ内キャッシュ・開始忘れ</div>
      </div>
    </div>
  `,

  '1-value': `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; width: 100%;">
      <div style="background: rgba(20, 184, 166, 0.2); border: 2px solid #14b8a6; border-radius: 20px; padding: 20px; width: 100%; text-align: center;">
        <div style="font-size: 15px; color: #99f6e4; font-weight: 700;">基本の換算レート</div>
        <div style="font-size: 44px; font-weight: 900; color: #ffffff; margin-top: 4px;">
          1 <span style="font-size: 24px; color: #2dd4bf;">pt</span> ＝ 1 <span style="font-size: 24px; color: #2dd4bf;">円</span>
        </div>
      </div>
      <div style="font-size: 16px; color: #cbd5e1; font-weight: 600;">100円課金で 1〜2 pt 還元</div>
    </div>
  `,

  '100-value': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="font-size: 14px; color: #7dd3fc; font-weight: 700; text-align: center;">100ポイント貯める課金額</div>
      <div style="display: flex; justify-content: space-between; background: rgba(255,255,255,0.06); padding: 8px 14px; border-radius: 8px;">
        <span style="color: #cbd5e1; font-weight: 600;">ブロンズ (1.0%)</span>
        <span style="color: #ffffff; font-weight: 800;">10,000円</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(255,255,255,0.06); padding: 8px 14px; border-radius: 8px;">
        <span style="color: #cbd5e1; font-weight: 600;">ゴールド (1.3%)</span>
        <span style="color: #ffffff; font-weight: 800;">約 7,700円</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(14, 165, 233, 0.2); border: 1px solid #0ea5e9; padding: 8px 14px; border-radius: 8px;">
        <span style="color: #bae6fd; font-weight: 700;">ダイヤモンド (2.0%)</span>
        <span style="color: #ffffff; font-weight: 900;">5,000円</span>
      </div>
    </div>
  `,

  'cash-conversion': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: rgba(239, 68, 68, 0.15); border: 1.5px solid rgba(239, 68, 68, 0.5); border-radius: 12px; padding: 12px 18px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #fca5a5; font-weight: 700;">現金化・PayPay交換</div>
        <div style="font-size: 26px; font-weight: 900; color: #ef4444; margin-top: 2px;">公式規約で不可 ✕</div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.15); border: 1.5px solid rgba(16, 185, 129, 0.5); border-radius: 12px; padding: 12px 18px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #6ee7b7; font-weight: 700;">使う予定に合わせて選ぶ</div>
        <div style="font-size: 22px; font-weight: 900; color: #ffffff; margin-top: 2px;">クレジット・ゲームアイテム</div>
      </div>
    </div>
  `,

  'cannot-join': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="display: flex; align-items: center; gap: 10px; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); padding: 10px 14px; border-radius: 10px;">
        <span style="color: #fbbf24; font-weight: 900;">1.</span>
        <span style="color: #ffffff; font-weight: 700; font-size: 16px;">年齢条件（18歳以上）</span>
      </div>
      <div style="display: flex; align-items: center; gap: 10px; background: rgba(255, 255, 255, 0.05); padding: 10px 14px; border-radius: 10px;">
        <span style="color: #94a3b8; font-weight: 900;">2.</span>
        <span style="color: #ffffff; font-weight: 700; font-size: 16px;">国/地域設定（日本）</span>
      </div>
      <div style="display: flex; align-items: center; gap: 10px; background: rgba(255, 255, 255, 0.05); padding: 10px 14px; border-radius: 10px;">
        <span style="color: #94a3b8; font-weight: 900;">3.</span>
        <span style="color: #ffffff; font-weight: 700; font-size: 16px;">支払いプロファイルの有効性</span>
      </div>
    </div>
  `,

  'earn-free': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #a7f3d0; font-weight: 700;">方法 1</div>
        <div style="font-size: 18px; font-weight: 900; color: #ffffff;">毎週のウィークリーリワード</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.06); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">方法 2</div>
        <div style="font-size: 18px; font-weight: 900; color: #ffffff;">無料アプリインストール特典</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.06); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">方法 3</div>
        <div style="font-size: 18px; font-weight: 900; color: #ffffff;">購入不要のクエスト</div>
      </div>
    </div>
  `,

  'super-weekly': `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; width: 100%;">
      <div style="background: linear-gradient(135deg, rgba(168, 85, 247, 0.25) 0%, rgba(236, 72, 153, 0.2) 100%); border: 2px solid #c084fc; border-radius: 18px; padding: 16px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #f3e8ff; font-weight: 800; letter-spacing: 0.5px;">プラチナ・ダイヤモンド限定</div>
        <div style="font-size: 32px; font-weight: 900; color: #ffffff; margin-top: 4px;">最大 1,000 pt</div>
      </div>
      <div style="font-size: 15px; color: #d8b4fe; font-weight: 700;">Pixel端末・特別賞品が当たるチャンス</div>
    </div>
  `,

  'fastest-silver': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: rgba(148, 163, 184, 0.15); border: 1.5px solid rgba(148, 163, 184, 0.5); border-radius: 16px; padding: 14px 20px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #cbd5e1; font-weight: 700;">シルバー達成条件</div>
        <div style="font-size: 38px; font-weight: 900; color: #ffffff; margin-top: 2px;">250 <span style="font-size: 20px; color: #94a3b8;">pt</span></div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; border-radius: 10px; padding: 8px 16px; font-size: 16px; color: #ffffff; font-weight: 800;">
        ✓ 毎週のリワードが永久解放！
      </div>
    </div>
  `,

  'super-ticket': `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; width: 100%;">
      <div style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.25) 0%, rgba(217, 119, 6, 0.15) 100%); border: 2px dashed #f59e0b; border-radius: 16px; padding: 18px 24px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #fde68a; font-weight: 800; letter-spacing: 2px;">PREMIUM REWARD</div>
        <div style="font-size: 28px; font-weight: 900; color: #ffffff; margin-top: 4px;">SUPER TICKET</div>
      </div>
      <div style="font-size: 15px; color: #cbd5e1; font-weight: 600;">使い方・獲得条件・対象キャンペーン解説</div>
    </div>
  `,

  'credit-not-working': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(239, 68, 68, 0.15); border: 1.5px solid rgba(239, 68, 68, 0.4); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #fca5a5; font-weight: 700;">残高上限エラー</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">Google Play残高の上限に達している</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">有効期限</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">交換したクレジットは1年で失効</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">アカウント不一致</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">課金時と別のアカウントが選択中</div>
      </div>
    </div>
  `,

  'coupon-not-applied': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(249, 115, 22, 0.15); border: 1.5px solid rgba(249, 115, 22, 0.4); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #fed7aa; font-weight: 700;">最低金額未達</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">例: 500円クーポンは500円以上の商品</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">アカウント対象外</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">特典を受け取ったアカウントを確認</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">割引なしで続ける場合</div>
        <div style="font-size: 17px; font-weight: 800; color: #ffffff;">最終金額を見て購入を判断</div>
      </div>
    </div>
  `,

  '500-1000-value': `
    <div style="display: flex; flex-direction: column; gap: 12px; width: 100%;">
      <div style="background: rgba(2, 132, 199, 0.2); border: 1.5px solid #0284c7; border-radius: 12px; padding: 12px 18px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline;">
          <span style="font-size: 20px; font-weight: 900; color: #ffffff;">500 pt</span>
          <span style="font-size: 18px; font-weight: 800; color: #38bdf8;">＝ 500円相当</span>
        </div>
        <div style="font-size: 13px; color: #bae6fd; margin-top: 4px;">必要課金額: 2.5万〜5万円</div>
      </div>
      <div style="background: rgba(2, 132, 199, 0.2); border: 1.5px solid #0284c7; border-radius: 12px; padding: 12px 18px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline;">
          <span style="font-size: 20px; font-weight: 900; color: #ffffff;">1,000 pt</span>
          <span style="font-size: 18px; font-weight: 800; color: #38bdf8;">＝ 1,000円相当</span>
        </div>
        <div style="font-size: 13px; color: #bae6fd; margin-top: 4px;">必要課金額: 5万〜10万円（ゴールド到達）</div>
      </div>
    </div>
  `,

  'levels-guide': `
    <div style="display: flex; flex-direction: column; gap: 8px; width: 100%;">
      <div style="display: flex; justify-content: space-between; background: rgba(129, 140, 248, 0.2); border-left: 4px solid #818cf8; padding: 6px 14px; border-radius: 6px;">
        <span style="color: #c7d2fe; font-weight: 800;">ダイヤモンド</span>
        <span style="color: #ffffff; font-weight: 800;">15,000 pt (2.0%)</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(99, 102, 241, 0.15); border-left: 4px solid #6366f1; padding: 6px 14px; border-radius: 6px;">
        <span style="color: #a5b4fc; font-weight: 800;">プラチナ</span>
        <span style="color: #ffffff; font-weight: 800;">4,000 pt (1.4%)</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(245, 158, 11, 0.15); border-left: 4px solid #f59e0b; padding: 6px 14px; border-radius: 6px;">
        <span style="color: #fde68a; font-weight: 800;">ゴールド</span>
        <span style="color: #ffffff; font-weight: 800;">1,000 pt (1.3%)</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(148, 163, 184, 0.15); border-left: 4px solid #94a3b8; padding: 6px 14px; border-radius: 6px;">
        <span style="color: #cbd5e1; font-weight: 800;">シルバー</span>
        <span style="color: #ffffff; font-weight: 800;">250 pt (1.25%)</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(217, 119, 6, 0.12); border-left: 4px solid #b45309; padding: 6px 14px; border-radius: 6px;">
        <span style="color: #fcd34d; font-weight: 700;">ブロンズ</span>
        <span style="color: #ffffff; font-weight: 700;">0 pt (1.0%)</span>
      </div>
    </div>
  `,

  'device-change': `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; width: 100%;">
      <div style="display: flex; align-items: center; gap: 16px;">
        <div style="background: rgba(13, 148, 136, 0.2); border: 1.5px solid #0d9488; border-radius: 12px; padding: 12px 18px; text-align: center;">
          <div style="font-size: 13px; color: #5eead4;">旧端末</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff;">Google垢</div>
        </div>
        <div style="font-size: 24px; color: #2dd4bf; font-weight: 900;">➔</div>
        <div style="background: rgba(13, 148, 136, 0.2); border: 1.5px solid #0d9488; border-radius: 12px; padding: 12px 18px; text-align: center;">
          <div style="font-size: 13px; color: #5eead4;">新端末</div>
          <div style="font-size: 18px; font-weight: 800; color: #ffffff;">自動同期</div>
        </div>
      </div>
      <div style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; border-radius: 10px; padding: 10px 18px; text-align: center; color: #ffffff; font-weight: 800; font-size: 16px;">
        ✓ ポイント・ランクは消えません！
      </div>
    </div>
  `,

  'country-change': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(220, 38, 38, 0.2); border: 1.5px solid #dc2626; border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #fca5a5; font-weight: 700;">重要制限</div>
        <div style="font-size: 18px; font-weight: 900; color: #ffffff;">変更間隔は少なくとも90日</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 10px 16px;">
        <div style="font-size: 13px; color: #cbd5e1; font-weight: 700;">残高・ポイント</div>
        <div style="font-size: 16px; font-weight: 800; color: #ffffff;">旧国のポイント・残高は引き継げない</div>
      </div>
    </div>
  `,

  'campaign-base': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="background: rgba(245, 158, 11, 0.2); border: 1.5px solid #f59e0b; border-radius: 12px; padding: 12px 16px; text-align: center;">
        <div style="font-size: 13px; color: #fde68a; font-weight: 700;">最大還元率</div>
        <div style="font-size: 26px; font-weight: 900; color: #ffffff; margin-top: 2px;">3倍 〜 最大7倍</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.06); border-radius: 12px; padding: 10px 16px; font-size: 15px; color: #e2e8f0; font-weight: 700; text-align: center;">
        予定課金はキャンペーンを待つのが鉄則！
      </div>
    </div>
  `,

  'getting-started-base': `
    <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
      <div style="display: flex; align-items: center; gap: 12px; background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; border-radius: 12px; padding: 10px 16px;">
        <span style="background: #10b981; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 900;">1</span>
        <span style="font-size: 16px; font-weight: 800; color: #ffffff;">Playストアから無料登録</span>
      </div>
      <div style="display: flex; align-items: center; gap: 12px; background: rgba(255,255,255,0.06); border-radius: 12px; padding: 10px 16px;">
        <span style="background: #64748b; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 900;">2</span>
        <span style="font-size: 16px; font-weight: 800; color: #ffffff;">100円課金ごとに1pt貯まる</span>
      </div>
      <div style="display: flex; align-items: center; gap: 12px; background: rgba(255,255,255,0.06); border-radius: 12px; padding: 10px 16px;">
        <span style="background: #64748b; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 900;">3</span>
        <span style="font-size: 16px; font-weight: 800; color: #ffffff;">ランクアップで還元率アップ</span>
      </div>
    </div>
  `,

  'weekly-reward-base': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: rgba(59, 130, 246, 0.2); border: 1.5px solid #3b82f6; border-radius: 16px; padding: 16px 20px; width: 100%; text-align: center;">
        <div style="font-size: 14px; color: #93c5fd; font-weight: 700;">毎週金曜日 リセット</div>
        <div style="font-size: 32px; font-weight: 900; color: #ffffff; margin-top: 4px;">ハズレなし無料抽選</div>
      </div>
      <div style="font-size: 15px; color: #cbd5e1; font-weight: 700;">シルバー以上で毎週ポイントがもらえる</div>
    </div>
  `,

  'best-use-base': `
    <div style="display: flex; flex-direction: column; gap: 8px; width: 100%;">
      <div style="display: flex; justify-content: space-between; background: rgba(16, 185, 129, 0.2); border-left: 4px solid #10b981; padding: 8px 14px; border-radius: 6px;">
        <span style="color: #6ee7b7; font-weight: 800;">1位: ゲーム内アイテム</span>
        <span style="color: #ffffff; font-weight: 800;">還元率 最大</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(56, 189, 248, 0.15); border-left: 4px solid #38bdf8; padding: 8px 14px; border-radius: 6px;">
        <span style="color: #7dd3fc; font-weight: 800;">2位: 専用クーポン</span>
        <span style="color: #ffffff; font-weight: 800;">高コスパ</span>
      </div>
      <div style="display: flex; justify-content: space-between; background: rgba(255, 255, 255, 0.06); border-left: 4px solid #94a3b8; padding: 8px 14px; border-radius: 6px;">
        <span style="color: #cbd5e1; font-weight: 800;">3位: Playクレジット</span>
        <span style="color: #ffffff; font-weight: 800;">全アプリ共通</span>
      </div>
    </div>
  `,

  'diamond-worth-it-base': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: linear-gradient(135deg, rgba(129, 140, 248, 0.25) 0%, rgba(99, 102, 241, 0.15) 100%); border: 2px solid #818cf8; border-radius: 16px; padding: 14px 20px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #c7d2fe; font-weight: 700;">最上位ダイヤモンド</div>
        <div style="font-size: 32px; font-weight: 900; color: #ffffff; margin-top: 2px;">還元率 2.0%</div>
      </div>
      <div style="font-size: 15px; color: #cbd5e1; font-weight: 700;">VIPサポート・限定グッズの損得計算</div>
    </div>
  `,

  'multiple-accounts-base': `
    <div style="display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%;">
      <div style="background: rgba(239, 68, 68, 0.15); border: 1.5px solid rgba(239, 68, 68, 0.5); border-radius: 12px; padding: 12px 18px; width: 100%; text-align: center;">
        <div style="font-size: 13px; color: #fca5a5; font-weight: 700;">ポイント合算・移行</div>
        <div style="font-size: 26px; font-weight: 900; color: #ef4444; margin-top: 2px;">合算不可 ✕</div>
      </div>
      <div style="background: rgba(255, 255, 255, 0.06); border-radius: 12px; padding: 12px 16px; width: 100%; text-align: center; font-size: 15px; color: #e2e8f0; font-weight: 700;">
        課金アカウントを1つに集約するのが最得！
      </div>
    </div>
  `,


  'au-kantan-kessai-google-play-campaign': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fb923c;border-radius:16px;background:rgba(249,115,22,0.16);">
      <div style="font-size:17px;color:#fed7aa;font-weight:700;">2026/12/1〜2027/1/12</div>
      <strong style="display:block;font-size:28px;color:#fff;margin:12px 0;">1,000万pt山分け</strong>
      <div style="font-size:16px;color:#ffedd5;">初・久々は最大5,000Ponta還元</div>
    </div>
  `,

  'google-play-gift-card-present': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #34d399;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">クリスマス・お年玉</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">物理カード vs デジタル</strong>
      <div style="font-size:16px;color:#d1fae5;">贈る相手の年齢と国設定を確認</div>
    </div>
  `,

  'paypay-prepaid-card-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #38bdf8;border-radius:16px;background:rgba(56,189,248,0.16);">
      <div style="font-size:17px;color:#bae6fd;font-weight:700;">クレカなしの決済</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">PayPay・プリペイド</strong>
      <div style="font-size:16px;color:#e0f2fe;">Play Pointsも通常どおり付与</div>
    </div>
  `,

  'google-play-purchase-authentication': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #10b981;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">誤課金・勝手課金を防止</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">購入の確認を「毎回」に</strong>
      <div style="font-size:16px;color:#d1fae5;">登録した指紋と家族の購入承認</div>
    </div>
  `,

  'google-play-error-codes-fix': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #f87171;border-radius:16px;background:rgba(239,68,68,0.16);">
      <div style="font-size:17px;color:#fecaca;font-weight:700;">OR-HDT / OR-CCSEH / DF-DFERH</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">コード別 切り分け順</strong>
      <div style="font-size:16px;color:#fee2e2;">コードを末尾まで照合</div>
    </div>
  `,

  'iphone-to-android-google-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #2dd4bf;border-radius:16px;background:rgba(20,184,166,0.16);">
      <div style="font-size:17px;color:#99f6e4;font-weight:700;">iOS → Android 機種変更</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">有償石・サブスク整理</strong>
      <div style="font-size:16px;color:#ccfbf1;">初日は課金前にPlay Points登録</div>
    </div>
  `,

  'google-play-receipt-invoice': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #94a3b8;border-radius:16px;background:rgba(148,163,184,0.16);">
      <div style="font-size:17px;color:#cbd5e1;font-weight:700;">注文番号・PDF保存</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">領収書とインボイス</strong>
      <div style="font-size:16px;color:#e2e8f0;">適格請求書は取引ごとに確認</div>
    </div>
  `,

  'rakuten-mobile-carrier-billing-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fb7185;border-radius:16px;background:rgba(244,63,94,0.16);">
      <div style="font-size:17px;color:#fecdd3;font-weight:700;">月2,000円以上でSPU+2倍</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">楽天キャリア決済</strong>
      <div style="font-size:16px;color:#ffe4e6;">対象の買い物と月の合計額を確認</div>
    </div>
  `,

  'google-account-delete-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fbbf24;border-radius:16px;background:rgba(245,158,11,0.16);">
      <div style="font-size:17px;color:#fde68a;font-weight:700;">退会・アカウント削除前</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">残高・定期購入の確認</strong>
      <div style="font-size:16px;color:#fef3c7;">契約の請求元と更新日を確認</div>
    </div>
  `,

  'play-points-country-differences': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #38bdf8;border-radius:16px;background:rgba(56,189,248,0.16);">
      <div style="font-size:17px;color:#bae6fd;font-weight:700;">公式36か国・主要6地域</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">日・米・韓・台・香・印</strong>
      <div style="font-size:16px;color:#e0f2fe;">言語ではなくPlayの国で決まる</div>
    </div>
  `,

  'umamusume-webstore-vs-google-play': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #34d399;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">Cygames WebStore vs GP</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">有償ジュエル OS共有</strong>
      <div style="font-size:16px;color:#d1fae5;">増量・限定パックとPlay Points比較</div>
    </div>
  `,

  'wutheringwaves-lunite-subscription-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #60a5fa;border-radius:16px;background:rgba(59,130,246,0.16);">
      <div style="font-size:17px;color:#bfdbfe;font-weight:700;">公式チャージセンター vs GP</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">月相観測パス・星声</strong>
      <div style="font-size:16px;color:#dbeafe;">日程逆算とPlay Pointsを比較</div>
    </div>
  `,

  'shadowversewb-webstore-vs-google-play': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #818cf8;border-radius:16px;background:rgba(99,102,241,0.16);">
      <div style="font-size:17px;color:#c7d2fe;font-weight:700;">Cygames WebStore vs GP</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">クリスタル・パス比較</strong>
      <div style="font-size:16px;color:#e0e7ff;">解放前に所持数と報酬を確認</div>
    </div>
  `,

  'mementomori-webstore-vs-google-play': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #c084fc;border-radius:16px;background:rgba(168,85,247,0.16);">
      <div style="font-size:17px;color:#e9d5ff;font-weight:700;">Webストア vs Google Play</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">月間ブースト・盟約特権</strong>
      <div style="font-size:16px;color:#f3e8ff;">定期購入の扱いに気をつけて選ぶ</div>
    </div>
  `,

  'reverse1999-roaring-month-play-points': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #f59e0b;border-radius:16px;background:rgba(245,158,11,0.16);">
      <div style="font-size:17px;color:#fde68a;font-weight:700;">咆哮のひと月・純雨の雫</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">雨の雫 貯蓄と課金計画</strong>
      <div style="font-size:16px;color:#fef3c7;">開催終了日までの受取数で選ぶ</div>
    </div>
  `,
  '2026-12-13-monst-orb50-exchange-reset-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #f59e0b;border-radius:16px;background:rgba(245,158,11,0.16);">
      <div style="font-size:17px;color:#fde68a;font-weight:700;">モンストWebショップ</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">オーブ×50 交換回数リセット</strong>
      <div style="font-size:16px;color:#fef3c7;">12月28日予定｜ポイント残高は維持</div>
    </div>
  `,
  '2026-12-13-google-store-holiday-sale-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #38bdf8;border-radius:16px;background:rgba(56,189,248,0.16);">
      <div style="font-size:17px;color:#bae6fd;font-weight:700;">12/11〜12/29 ホリデーセール</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">Pixel 11 Pro 即時値引＋特典</strong>
      <div style="font-size:16px;color:#e0f2fe;">ストアポイントとPlay Pointsは別残高</div>
    </div>
  `,
  '2026-12-13-google-play-digital-gift-20percent-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #34d399;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">第2ターム 12/21〜・第3 12/29〜</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">最大20％分ギフトコード</strong>
      <div style="font-size:16px;color:#d1fae5;">3,000円→600円｜Androidアプリ限定</div>
    </div>
  `,
  '2026-12-13-ace-attorney-winter-sale-google-play-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #60a5fa;border-radius:16px;background:rgba(59,130,246,0.16);">
      <div style="font-size:17px;color:#bfdbfe;font-weight:700;">〜2027/1/5 CAPCOMセール</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">逆転裁判4・5・6＆大逆転1・2</strong>
      <div style="font-size:16px;color:#dbeafe;">Android版 990円〜｜Playクレジット対応</div>
    </div>
  `,
  '2026-12-13-pokemon-go-pass-december-2026-webstore': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #2dd4bf;border-radius:16px;background:rgba(45,212,191,0.16);">
      <div style="font-size:17px;color:#99f6e4;font-weight:700;">進行 〜1/5・受取 〜1/7</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">GOパスデラックス 12月版</strong>
      <div style="font-size:16px;color:#ccfbf1;">Web Store道具特典 vs Google Play</div>
    </div>
  `,
  '2026-12-13-dpay-digital-egift-10000-lottery': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fb7185;border-radius:16px;background:rgba(244,63,94,0.16);">
      <div style="font-size:17px;color:#fecdd3;font-weight:700;">12/10〜1/11 要エントリー</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">最大10,000 dポイント抽選</strong>
      <div style="font-size:16px;color:#ffe4e6;">デジタルeギフト 1回1,000円以上</div>
    </div>
  `,
  '2026-12-13-dpay-game-webstore-lottery-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fbbf24;border-radius:16px;background:rgba(245,158,11,0.16);">
      <div style="font-size:17px;color:#fde68a;font-weight:700;">〜1/12 対象Webストア限定</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">最大50,000 dポイント抽選</strong>
      <div style="font-size:16px;color:#fef3c7;">3,000円ごとに1口｜Play課金と比較</div>
    </div>
  `,
  '2026-12-13-monst-webshop-v-coupon-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #34d399;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">12/1〜1/31 三井住友カード</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">Vクーポン 最大+10%</strong>
      <div style="font-size:16px;color:#d1fae5;">月上限500pt・1月は再取得必須</div>
    </div>
  `,
  '2026-12-13-google-play-digital-gift-not-delivered': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #f87171;border-radius:16px;background:rgba(248,113,113,0.16);">
      <div style="font-size:17px;color:#fecaca;font-weight:700;">買い直し不要で再送信可</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">ギフト未着・誤送信の対処</strong>
      <div style="font-size:16px;color:#fee2e2;">注文番号（Order ID）で購入者が申請</div>
    </div>
  `,
  '2026-12-13-play-points-brand-gift-cards': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #38bdf8;border-radius:16px;background:rgba(56,189,248,0.16);">
      <div style="font-size:17px;color:#bae6fd;font-weight:700;">Android 150pt超から充当可</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">ブランド専用ギフトカード</strong>
      <div style="font-size:16px;color:#e0f2fe;">不足額併用可｜Playギフト自体は対象外</div>
    </div>
  `,
  '2026-12-13-google-play-games-leagues-rewards': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fbbf24;border-radius:16px;background:rgba(245,158,11,0.16);">
      <div style="font-size:17px;color:#fde68a;font-weight:700;">日本対応・参加登録必須</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">Play Games リーグ報酬</strong>
      <div style="font-size:16px;color:#fef3c7;">同一アカウント連携＆受取期限に注意</div>
    </div>
  `,
  '2026-12-13-google-play-games-sidekick-guide': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #2dd4bf;border-radius:16px;background:rgba(45,212,191,0.16);">
      <div style="font-size:17px;color:#99f6e4;font-weight:700;">ゲーム中オーバーレイ機能</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">Play Games アシスタント</strong>
      <div style="font-size:16px;color:#ccfbf1;">クーポン確認・移動・完全オフ手順</div>
    </div>
  `,
  '2026-12-13-google-play-pass-pc-guide': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #60a5fa;border-radius:16px;background:rgba(59,130,246,0.16);">
      <div style="font-size:17px;color:#bfdbfe;font-weight:700;">500以上が追加料金なし</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">PC版 Google Play Pass</strong>
      <div style="font-size:16px;color:#dbeafe;">ポイント特典・ブースターはPC非対応</div>
    </div>
  `,
  '2026-12-13-pokemon-go-reward-road-guide': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #fb7185;border-radius:16px;background:rgba(244,63,94,0.16);">
      <div style="font-size:17px;color:#fecdd3;font-weight:700;">毎月末リセットに注意</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">ポケモンGO リワードロード</strong>
      <div style="font-size:16px;color:#ffe4e6;">Web Storeログインで手動受取必須</div>
    </div>
  `,
  '2026-12-13-pokemon-go-paid-gifts-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #a78bfa;border-radius:16px;background:rgba(139,92,246,0.16);">
      <div style="font-size:17px;color:#ddd6fe;font-weight:700;">先行5か国（日本は未定）</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">ポケモンGO 有料プレゼント</strong>
      <div style="font-size:16px;color:#ede9fe;">贈り主のみリワード付与・1日20個</div>
    </div>
  `,
  '2026-12-13-google-play-pc-game-dojo-2026': `
    <div style="text-align:center;width:100%;padding:22px 14px;border:2px solid #34d399;border-radius:16px;background:rgba(16,185,129,0.16);">
      <div style="font-size:17px;color:#a7f3d0;font-weight:700;">〜12月15日(火) 23:59締切</div>
      <strong style="display:block;font-size:27px;color:#fff;margin:12px 0;">はじめてのPCゲーム道場</strong>
      <div style="font-size:16px;color:#d1fae5;">特番18時＆3,000pt抽選・PC版の魅力</div>
    </div>
  `
};

module.exports = { VISUAL_CARDS };
