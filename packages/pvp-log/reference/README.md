# Crystalline Conflict in ACT's logs

What the network log of the FFXIV ACT plugin says about a Crystalline Conflict (CC) match, and the IDs needed to read it. Everything here is for game version 2026.11.25.

The same data is in `pvp.json`, with the English tooltips. IDs are decimal here and hexadecimal in the log.

## Finding a match

1. Line 01 (ChangeZone) with one of the territories below.
2. Line 33 with command `40000001`: the gates open.
3. Line 33 with command `40000002`: the match is over.

`40000010` is overtime. The time between 2 and 3 is within a second of the time on the results screen.

| Map | Japanese | Territory | Custom match | Casual duty | Ranked duty |
| --- | --- | --- | --- | --- | --- |
| the Palaistra | パライストラ | 1032 | 1058 | 835 | 838, 841, 847, 850, 853, 856, 859 |
| the Volcanic Heart | ヴォルカニック・ハート | 1033 | 1059 | 836 | 839, 842, 848, 851, 854, 857, 860 |
| Cloud Nine | クラウドナイン | 1034 | 1060 | 837 | 840, 843, 849, 852, 855, 858, 861 |
| the Clockwork Castletown | 東方絡繰御殿 | 1116 | 1117 | 912 | 913, 914, 915, 916, 917, 918, 919, 920, 921, 922 |
| the Red Sands | レッド・サンズ | 1138 | 1139 | 967 | 968, 969, 970, 971, 972, 973, 974, 975, 976, 977 |
| the Bayside Battleground | ベイサイド・バトルグラウンド | 1293 | 1294 | 1046 | 1047, 1048, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056 |
| Archeia Harmonias | ハルモニア戦争図書館 | 1357 | 1358 | 1102 | 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1112 |

Casual and ranked use the same territory. Line 33 tells them apart: the last four digits of its instance ID (`8003XXXX`) are the InstanceContent ID.

| Map | Casual | Ranked | Custom |
| --- | --- | --- | --- |
| the Palaistra | 9C5B | 9C5E | 9C61 |
| the Volcanic Heart | 9C5C | 9C5F | 9C62 |
| Cloud Nine | 9C5D | 9C60 | 9C63 |
| the Clockwork Castletown | 9C64 | 9C65 | 9C66 |
| the Red Sands | 9C67 | 9C68 | 9C69 |
| the Bayside Battleground | 9C6A | 9C6B | 9C6C |
| Archeia Harmonias | 9C6D | 9C6E | 9C6F |

The first two ranked duties of each map have the casual ID, so those matches look like casual ones.

## Players and teams

- The ten players are in the 03 lines after the zone change, with job and world.
- The log doesn't have the teams. The two groups of starting positions give them, and **Astra always starts further west** (smaller X). This was right for all 90 players in 9 matches, on all 7 maps.
- The crystal is the NPC with name ID 11350. Its name depends on the game's language.
- Pets and turrets have their owner in the 03 line.

## Damage and healing

- Damage doesn't depend on gear or stats. An action with a potency of 8,000 does 8,000 before reductions, and a player has about 50,000 to 70,000 HP.
- Damage on lines 21 and 22 is **after** reductions and shields. What a shield absorbed isn't on the line. It shows as a drop in the shield percentage on lines 37 and 38.
- Guard takes off 99%, so hits on a guarding player look tiny. Some actions ignore it.
- Lines 21 and 22 appear when an action is used and again when it hits. The first has the full animation lock (0.6 s for most actions), the second a shorter one.
- All healing over time on a player arrives as one line 24 with status 0. With several such statuses it has to be split between them.
- The damage in the log doesn't add up to exactly what the results screen shows. In the 9 matches it was typically about 7% off.

Not in the log: the results screen and ranks.

## Less damage

| ID | Status | Japanese | Reduction | On | Notes |
| --- | --- | --- | --- | --- | --- |
| 1240 | Chiten | 必殺剣・地天 | 33% | the player hit |  |
| 1415 | Protect | プロテス | 10% | the player hit |  |
| 1452 | Lady of Crowns | クラウンレディ | 10% | the player hit |  |
| 2052 | Fan Dance | 扇の舞い | 20% | the player hit |  |
| 2178 | Warden's Grace | 時神の護り | 25% | the player hit |  |
| 2282 | Embolden | エンボルデン | 8% | the player hit |  |
| 3037 | Salted Earth | ソルトアース | 20% | the player hit |  |
| 3052 | Relentless Rush | 連続剣 | 25% | the player hit |  |
| 3054 | Guard | 防御 | 99% | the player hit |  |
| 3088 | Catalyze | 激励 | 10% | the player hit |  |
| 3106 | Celestial Tide | 星河一天［害］ | 10% | the attacker | per stack |
| 3162 | Honing Dance | 刃の舞い | 25% | the player hit |  |
| 3179 | Horrid Roar | ホリッドロア | 50% | the attacker | only between the two players |
| 3188 | Shield Oath | 忠義の盾 | 15% | the player hit |  |
| 3210 | Phalanx | ファランクス | 33% | the player hit |  |
| 3224 | Radiant Aegis | 守りの光 | 25% | the player hit |  |
| 3232 | Revelation | リヴァレーション | 50% | the attacker |  |
| 3242 | Monomachy | モノマキー | 15% | the attacker | only between the two players |
| 3256 | Orogeny | オロジェネシス | 10% | the attacker |  |
| 3673 | Guard | 防御［弱］ | 50% | the player hit |  |
| 4096 | Hardened Scales | 蛇鱗 | 50% | the player hit |  |
| 4117 | Chocobastion | ウォール・オブ・ファット［被］ | 25% | the player hit |  |
| 4295 | Heart of Corundum | ハート・オブ・コランダム | 10% | the player hit |  |
| 4304 | Doton | 土遁の術 | 15% | the player hit |  |
| 4316 | Wreath of Ice | リース・オブ・アイス | 20% | the player hit |  |
| 4320 | Forte | フォルテ | 50% | the player hit |  |
| 4333 | Lethargy | レサージー | 33% | the attacker |  |
| 5531 | Mountain Buster | マウンテンバスター | 15% | the player hit |  |

Several multiply. 3054 is the normal Guard, and 3673 is a Guard halved by Shield Smite or Chain Stratagem.

No damage at all:

| ID | Status | Japanese |
| --- | --- | --- |
| 1302 | Hallowed Ground | インビンシブル |
| 3119 | Mesotes | メソテース |

Mesotes doesn't work against enemies who have Lype.

## More damage

| ID | Status | Japanese | Increase | On | Notes |
| --- | --- | --- | --- | --- | --- |
| 1406 | Chain Stratagem | 連環計 | 10% | the player hit |  |
| 1451 | Lord of Crowns | クラウンロード | 10% | the player hit |  |
| 2022 | Saber Dance | 剣の舞い | 10% | the attacker |  |
| 2282 | Embolden | エンボルデン | 8% | the attacker |  |
| 3029 | Onslaught | オンスロート | 10% | the player hit |  |
| 3053 | Relentless Shrapnel | 連続剣［被］ | 5% | the player hit | per stack |
| 3085 | Miracle of Nature | ミラクル・オブ・ネイチャー | 20% | the player hit |  |
| 3093 | Desperate Measures | 怒濤の計 | 10% | the attacker |  |
| 3105 | Celestial River | 星河一天 | 10% | the attacker | per stack |
| 3113 | Toxikon | トキシコン | 10% | the player hit |  |
| 3139 | Frontline March | 進撃のマーチ［被］ | 5% | the attacker |  |
| 3145 | Heroes' Fantasia | 英雄のファンタジア［被］ | 10% | the attacker |  |
| 3154 | Chain Saw | 回転のこぎり | 20% | the player hit |  |
| 4111 | Clawed Muse | イマジンクロー | 10% | the player hit |  |
| 4119 | Star Prism | スタープリズム | 10% | the attacker |  |
| 4283 | Shield Smite | シールドスマイト | 10% | the player hit |  |
| 4303 | Dokumori | 毒盛の術 | 10% | the player hit |  |

Increases that a player only gives themselves aren't listed.

## Crowd control

Can't act, or can't control their character:

| ID | Status | Japanese |
| --- | --- | --- |
| 1343 | Stun | スタン |
| 1347 | Silence | 沈黙 |
| 1348 | Sleep | 睡眠 |
| 3219 | Deep Freeze | 氷結 |
| 3085 | Miracle of Nature | ミラクル・オブ・ネイチャー |
| 3023 | Hysteria | 恐慌 |
| 3024 | Seduced | 誘惑 |
| 3021 | Unguarded | 防御不可 |

Slowed or stuck:

| ID | Status | Japanese |
| --- | --- | --- |
| 1344 | Heavy | ヘヴィ |
| 1345 | Bind | バインド |

Knockbacks and draw-ins are effect types 0x20 to 0x23 on lines 21 and 22. Purify removes most crowd control, and Guard prevents it.

## Shields

In the order they're used up. Rarely seen ones are a guess.

| ID | Status | Japanese |
| --- | --- | --- |
| 4320 | Forte | フォルテ |
| 4115 | Tempera Grassa | テンペラグラッサ |
| 1308 | Blackest Night | ブラックナイト |
| 4097 | Armored Scales | 蛇鱗［バリア］ |
| 2861 | Crest of Time Borrowed | 守護のクレスト |
| 4114 | Tempera Coat | テンペラコート |
| 3109 | Eukrasian Diagnosis | エウクラシア・ディアグノシス |
| 3110 | Haima | ハイマ |
| 3173 | Thunderclap | 抜重歩法 |
| 3156 | Aether Mortar | エーテルモーター |
| 3097 | Seraphic Veil | セラフィックヴェール |
| 3164 | Honing Ovation | 刃の舞い【終】 |
| 3047 | Hypervelocity | ハイパーヴェロシティ |
| 3048 | Jugular Rip | ジャギュラーリップ |
| 4330 | Epicycle | エピサイクル |
| 4481 | Stoneskin II | ストンラスキン |
| 3098 | Consolation | コンソレイション |
| 3199 | Ogi Namikiri | 奥義波切 |
| 3234 | Enchanted Riposte | エンリポスト |
| 3049 | Abdomen Tear | アブドメンテアー |
| 3050 | Eye Gouge | アイガウジ |
| 3751 | Needle Veil | 鍼バリア |
| 4294 | Fated Brand | フェイテッドブランド |
| 2011 | Shade Shift | 残影 |
| 3200 | Kaeshi: Namikiri | 返し波切 |
| 3181 | Sky Shatter | スカイシャッター |
| 3086 | Aquaveil | アクアヴェール |
| 3031 | Stem the Tide | 原初の血煙 |
| 3235 | Enchanted Zwerchhau | エンツヴェルクハウ |
| 3026 | Holy Sheltron | ホーリーシェルトロン |
| 3221 | Burst | バースト |
| 3236 | Enchanted Redoublement | エンルドゥブルマン |
| 3100 | Nocturnal Benefic | アスペクト・ベネフィク［夜］ |
| 3087 | Galvanize | 鼓舞 |
| 3224 | Radiant Aegis | 守りの光 |
| 3186 | Huton | 風遁の術 |

## Healing

Healing over time, with the usual amount for each tick:

| ID | Status | Japanese | Tick |
| --- | --- | --- | --- |
| 2038 | Temperance | テンパランス：効果 | 4000 |
| 2862 | Crest of Time Returned | 活性のクレスト | 6000 |
| 3037 | Salted Earth | ソルトアース | 5000 |
| 3099 | Diurnal Benefic | アスペクト・ベネフィク［日］ | 3000 |
| 3189 | Meisui | 命水 | 5000 |
| 3230 | Everlasting Flight | 不死鳥の翼 | 4000 |
| 3752 | Oasal Balm | 憩いの水 | 5000 |
| 3753 | Oasal Balm | 憩いの水 | 7500 |

These have their own line 24:

| ID | Status | Japanese |
| --- | --- | --- |
| 4296 | Catharsis of Corundum | カタルシス・オブ・コランダム |
| 3111 | Haimatinon | ハイマの印 |
| 3104 | Macrocosmos | マクロコスモス |
| 2604 | Kardia | カルディア |
| 3230 | Everlasting Flight | 不死鳥の翼 |

These reduce healing by 15% each:

| ID | Status | Japanese |
| --- | --- | --- |
| 1306 | Sole Survivor | ソウルサバイバー |
| 3090 | Biolytic | 蠱毒 |
| 4111 | Clawed Muse | イマジンクロー |

They don't reduce healing that comes from damage dealt or from a share of max HP.

## Actions

"Usual damage" is the median in real matches, without guarded hits. "Status" columns are what the action applied in 9 matches, so rare ones can be missing.

### Every job

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 9971 | Optical Sight | 照準 | 1.5s | 5s |  |  |  | not in CC |
| 9973 | Spin Crusher | スピンクラッシャー |  | 3s |  |  |  | not in CC |
| 9974 | Laser X Sword | レーザーエックススウォード | 1.5s | 10s |  |  |  | not in CC |
| 9975 | 3000-tonze Missile | 超大型ミサイル | 2.5s | 15s |  |  |  | not in CC |
| 9977 | Steam Release | 蒸気噴射 |  | 5s |  |  |  | not in CC |
| 9978 | Flarethrower | 大火炎放射 | 2s | 10s |  |  |  | not in CC |
| 9979 | Double Rocket Punch | ダブルロケットパンチ |  | 3s |  |  |  | not in CC |
| 9980 | Mega Beam | メガビーム | 2s | 15s |  |  |  | not in CC |
| 9981 | Ceruleum Refill | 青燐水充填 |  | 30s |  |  |  | not in CC |
| 9982 | Cannonfire | 砲撃 | 1.5s | 1s |  |  |  | not in CC |
| 10057 | Dismount | 降りる |  | 3s |  |  |  | not in CC |
| 29054 | Guard | 防御 |  | 30s |  | Guard |  |  |
| 29055 | Standard-issue Elixir | 軍用エリクサー | 4.5s | 5s |  |  |  |  |
| 29056 | Purify | 浄化 |  | 4s |  | Resilience |  |  |
| 29057 | Sprint | スプリント |  | 1.5s |  | Sprint |  |  |
| 29711 | Recuperate | 快気 |  | 1s |  |  |  |  |
| 29735 | Guard | 防御 |  | 2.5s |  |  |  |  |

### PLD

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29058 | Fast Blade | ファストブレード |  | 2.5s | 5000 |  |  |  |
| 29059 | Riot Blade | ライオットソード |  | 2.5s | 6000 |  |  |  |
| 29060 | Royal Authority | ロイヤルアソリティ |  | 2.5s |  |  |  |  |
| 29061 | Atonement | ロイエ |  | 2.5s | 9000 | Supplication Ready |  |  |
| 29062 | Holy Spirit | ホーリースピリット |  | 12s | 8000 |  |  |  |
| 29065 | Intervene | インターヴィーン |  | 15s | 2000 |  | Stun |  |
| 29066 | Guardian | ガーディアン |  | 30s |  | Cover | Covered | defensive |
| 29067 | Holy Sheltron | ホーリーシェルトロン |  | 16s |  | Holy Sheltron |  | defensive |
| 29068 | Holy Sheltron | ホーリーシェルトロン |  |  | 9666 |  | Heavy |  |
| 29069 | Phalanx | ファランクス |  | 10s |  | Hallowed Ground, Blade of Faith Ready | Phalanx | limit break |
| 29071 | Blade of Faith | ブレード・オブ・フェイス |  | 2.5s | 10395 |  |  |  |
| 29072 | Blade of Truth | ブレード・オブ・トゥルース |  | 2.5s | 12000 |  |  |  |
| 29073 | Blade of Valor | ブレード・オブ・ヴァラー |  | 2.5s | 13000 |  |  |  |
| 41428 | Supplication | ゲベート |  | 2.5s | 10000 | Sepulchre Ready |  |  |
| 41429 | Sepulchre | グラブカッマー |  | 2.5s | 11000 |  |  |  |
| 41430 | Shield Smite | シールドスマイト |  | 24s | 8000 |  | Shield Smite |  |
| 41431 | Imperator | インペラトル |  | 20s | 4000 | Atonement Ready, Confiteor Ready | Sacred Claim |  |
| 42194 | Confiteor | コンフィテオル |  | 2.5s | 10000 |  |  |  |

### MNK

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29475 | Dragon Kick | 双竜脚 |  | 2.5s | 6000 |  |  |  |
| 29476 | Twin Snakes | 双掌打 |  | 2.5s | 6500 |  |  |  |
| 29477 | Demolish | 破砕拳 |  | 2.5s | 7000 |  |  |  |
| 29478 | Phantom Rush | 夢幻闘舞 |  | 2.5s | 17496 |  |  |  |
| 29481 | Rising Phoenix | 鳳凰の舞 |  | 12s | 4000 | Fire Resonance |  |  |
| 29482 | Riddle of Earth | 金剛の極意 |  | 24s |  | Earth Resonance,  |  | defensive |
| 29483 | Earth's Reply | 金剛転輪 |  | 1s | 9068 |  |  |  |
| 29484 | Thunderclap | 抜重歩法 |  | 8s |  | Thunderclap | Thunderclap |  |
| 29485 | Meteodrive | メテオドライヴ |  | 10s | 12000 |  |  | limit break |
| 41444 | Leaping Opo | 猿舞連撃 |  | 2.5s | 8000 |  |  |  |
| 41445 | Rising Raptor | 竜頷正拳撃 |  | 2.5s | 8500 |  |  |  |
| 41446 | Pouncing Coeurl | 虎襲崩拳 |  | 2.5s | 9000 |  |  |  |
| 41448 | Fire's Reply | 乾坤闘気弾 |  | 16s | 10200 |  |  |  |
| 41509 | Wind's Reply | 絶空拳 |  | 16s | 8000 | Wind Resonance | Pressure Point |  |

### WAR

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29074 | Heavy Swing | ヘヴィスウィング |  | 2.5s | 5198 |  |  |  |
| 29075 | Maim | メイム |  | 2.5s | 6300 |  |  |  |
| 29076 | Storm's Path | シュトルムヴィント |  | 2.5s | 7350 |  |  |  |
| 29077 | Inner Chaos | インナーカオス |  | 2.5s | 12600 | Burgeoning Fury |  |  |
| 29078 | Fell Cleave | フェルクリーヴ |  | 2.5s | 10000 | Burgeoning Fury |  |  |
| 29079 | Onslaught | オンスロート |  | 10s | 4864 |  | Onslaught |  |
| 29080 | Orogeny | オロジェネシス |  | 20s | 9555 |  | Orogeny |  |
| 29081 | Blota | ブロート |  | 16s |  | Inner Chaos Ready | Heavy |  |
| 29082 | Bloodwhetting | 原初の血気 |  | 20s |  | Chaotic Cyclone Ready, Bloodwhetting, Stem the Tide |  | defensive |
| 29083 | Primal Scream | 原初の怒号 |  | 10s |  | Inner Release, Thrill of Battle | Unguarded | limit break |
| 29084 | Primal Rend | プライマルレンド |  | 20s | 8000 | Primal Ruination Ready, Burgeoning Fury | Stun |  |
| 29736 | Chaotic Cyclone | カオティックサイクロン |  | 2.5s | 8096 | Burgeoning Fury |  |  |
| 41432 | Primal Ruination | ルイネーター |  | 2.5s | 10120 | Burgeoning Fury |  |  |
| 41433 | Primal Wrath | 原初の激震 |  | 1s | 6000 |  | Bind |  |

### DRG

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29486 | Raiden Thrust | 竜眼雷電 |  | 2.5s | 5000 |  |  |  |
| 29487 | Fang and Claw | 竜牙竜爪 |  | 2.5s | 6000 |  |  |  |
| 29488 | Wheeling Thrust | 竜尾大車輪 |  | 2.5s | 6901 |  |  |  |
| 29489 | Heavens' Thrust | ヘヴンスラスト |  | 2.5s | 10000 |  |  |  |
| 29490 | Chaotic Spring | 桜華繚乱 |  | 16s | 9000 |  |  |  |
| 29491 | Geirskogul | ゲイルスコグル |  | 20s | 5000 | Starcross Ready, Nastrond Ready |  |  |
| 29492 | Nastrond | ナーストレンド |  | 1s | 9817 |  |  |  |
| 29493 | High Jump | ハイジャンプ |  | 10s | 6000 | Heavensent |  |  |
| 29494 | Elusive Jump | イルーシブジャンプ |  | 20s |  | Firstminds' Focus, Elusive Jump |  |  |
| 29495 | Wyrmwind Thrust | 天竜点睛 |  | 2.5s | 14792 |  |  |  |
| 29496 | Horrid Roar | ホリッドロア |  | 20s | 3000 |  | Horrid Roar | defensive |
| 29497 | Sky High | スカイハイ |  | 10s |  | Sky High |  | limit break |
| 29498 | Sky Shatter | スカイシャッター |  | 1s | 31104 | Sky Shatter |  | limit break |
| 29499 | Sky Shatter | スカイシャッター |  | 1s |  |  |  | limit break |
| 41449 | Drakesbane | 雲蒸竜変 |  | 2.5s | 7380 |  |  |  |
| 41450 | Starcross | スタークロッサー |  | 2.5s | 15000 |  |  |  |

### BRD

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29391 | Powerful Shot | パワーショット | 1.5s | 2.5s | 6300 |  |  |  |
| 29392 | Pitch Perfect | ピッチパーフェクト |  | 2.5s | 9356 |  |  |  |
| 29393 | Apex Arrow | エイペックスアロー |  | 20s | 8347 | Frontliner's March, Blast Arrow Ready |  |  |
| 29394 | Blast Arrow | ブラストアロー |  | 2.5s | 10500 |  |  |  |
| 29395 | Silent Nocturne | 黙者のノクターン |  | 20s |  | Repertoire | Silence |  |
| 29399 | Repelling Shot | リペリングショット |  | 10s | 4725 | Repertoire | Bind |  |
| 29400 | the Warden's Paean | 時神のピーアン |  | 24s |  | Warden's Grace, The Warden's Paean | Warden's Grace, The Warden's Paean | defensive |
| 29401 | Final Fantasia | 英雄のファンタジア |  | 10s |  | Final Fantasia, Encore of Light Ready |  | limit break |
| 41464 | Harmonic Arrow | ハーモニックアロー |  | 12s | 9450 |  |  |  |
| 41465 | Harmonic Arrow | ハーモニックアロー |  | 12s | 6300 |  |  |  |
| 41466 | Harmonic Arrow | ハーモニックアロー |  | 12s | 5250 |  |  |  |
| 41467 | Encore of Light | 英雄のアンコール |  | 1s | 11550 |  |  |  |
| 41964 | Harmonic Arrow | ハーモニックアロー |  | 12s | 4725 |  |  |  |

### WHM

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29223 | Glare III | グレアガ | 1.5s | 2.5s | 6000 |  |  |  |
| 29224 | Cure II | ケアルラ | 1.5s | 12s |  |  |  |  |
| 29225 | Cure III | ケアルガ |  | 2.5s |  |  |  |  |
| 29226 | Afflatus Misery | ハート・オブ・ミゼリ |  | 16s | 12000 |  |  |  |
| 29227 | Aquaveil | アクアヴェール |  | 18s |  | Aquaveil | Aquaveil | defensive |
| 29228 | Miracle of Nature | ミラクル・オブ・ネイチャー |  | 24s |  |  | Miracle of Nature |  |
| 29229 | Seraph Strike | セラフストライク |  | 20s | 6000 | Protect, Cure III Ready, Sacred Sight | Protect |  |
| 29230 | Afflatus Purgation | ハート・オブ・パーゲーション |  | 10s | 18000 | Temperance | Stun | limit break |
| 41499 | Glare IV | グレアジャ |  | 2.5s | 9000 |  |  |  |

### BLM

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29649 | Fire | ファイア | 1.5s | 2.5s | 6750 | Astral Fire, Paradox |  |  |
| 29650 | Fire IV | ファイジャ | 1.5s | 2.5s | 11250 | Astral Fire III |  |  |
| 29651 | Flare | フレア | 1.5s | 2.5s | 15000 | Astral Fire III |  |  |
| 29653 | Blizzard | ブリザド |  | 2.5s | 4500 | Umbral Ice, Paradox |  |  |
| 29654 | Blizzard IV | ブリザジャ |  | 2.5s | 7500 | Umbral Ice III |  |  |
| 29655 | Freeze | フリーズ |  | 2.5s | 10000 | Umbral Ice III |  |  |
| 29657 | Burst | バースト |  | 20s | 15000 | Burst |  |  |
| 29658 | Xenoglossy | ゼノグロシー |  | 15s | 12000 |  |  |  |
| 29660 | Aetherial Manipulation | エーテリアルステップ |  | 8s |  |  |  |  |
| 29662 | Soul Resonance | ソウルレゾナンス |  | 10s |  | Soul Resonance, Elemental Star |  | limit break |
| 29663 | Paradox | パラドックス |  | 2.5s | 9000 | Astral Fire III, Umbral Ice III |  |  |
| 30896 | Fire III | ファイガ | 1.5s | 2.5s | 9000 | Astral Fire II |  |  |
| 30897 | Blizzard III | ブリザガ |  | 2.5s | 6000 | Umbral Ice II |  |  |
| 41473 | High Fire II | ハイファイラ | 1.5s | 2.5s | 12420 | Astral Fire |  |  |
| 41474 | High Blizzard II | ハイブリザラ |  | 2.5s | 8694 | Umbral Ice |  |  |
| 41475 | Elemental Weave | エレメントギフト |  | 20s |  |  |  |  |
| 41476 | Wreath of Fire | リース・オブ・ファイア |  | 20s |  | Wreath of Fire |  |  |
| 41477 | Wreath of Fire | リース・オブ・ファイア |  |  | 4500 |  |  |  |
| 41478 | Wreath of Ice | リース・オブ・アイス |  | 20s |  | Wreath of Ice |  | defensive |
| 41480 | Flare Star | フレアスター | 1.5s | 2.5s | 20000 |  | Burns |  |
| 41481 | Frost Star | グレイシャルスター |  | 2.5s | 20000 |  | Deep Freeze |  |
| 41510 | Lethargy | レサージー |  | 15s |  |  | Heavy, Lethargy |  |

### SMN

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29664 | Ruin III | ルインガ | 1.5s | 2.5s | 6000 |  |  |  |
| 29665 | Astral Impulse | アストラルインパルス | 1.5s | 2.5s | 8000 |  |  |  |
| 29666 | Fountain of Fire | 霊泉の炎 |  | 2.5s | 6000 |  |  |  |
| 29667 | Crimson Cyclone | クリムゾンサイクロン |  | 16s | 6000 | Crimson Strike Ready |  |  |
| 29668 | Crimson Strike | クリムゾンストライク |  | 2.5s | 11072 |  |  |  |
| 29669 | Slipstream | スリップストリーム | 1.5s | 24s | 9000 | Slipstream | Slipping |  |
| 29670 | Radiant Aegis | 守りの光 |  | 20s |  | Radiant Aegis | Radiant Aegis | defensive |
| 29671 | Mountain Buster | マウンテンバスター |  | 20s | 12000 | Mountain Buster | Stun |  |
| 29673 | Summon Bahamut | サモン・バハムート |  | 10s |  | Dreadwyrm Trance |  | limit break |
| 29678 | Summon Phoenix | サモン・フェニックス |  | 10s |  |  |  | limit break |
| 41482 | Ruin IV | ルインジャ |  | 2.5s | 8000 |  |  |  |
| 41483 | Necrotize | ミアズマノヴァ |  | 10s | 5000 | Further Ruin |  |  |
| 41484 | Deathflare | デスフレア |  | 20s | 10000 |  |  |  |
| 41485 | Brand of Purgatory | 煉獄の炎 |  | 20s | 7500 |  |  |  |

### SCH

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29231 | Broil IV | 極炎法 | 1.5s | 2.5s | 6000 |  |  |  |
| 29232 | Adloquium | 鼓舞激励の策 |  | 12s |  | Galvanize, Catalyze | Galvanize, Catalyze |  |
| 29233 | Biolysis | 蠱毒法 |  | 16s |  |  | Biolysis, Biolytic |  |
| 29234 | Deployment Tactics | 展開戦術 |  | 12s |  | Galvanize, Catalyze | Galvanize, Catalyze, Biolysis, Biolytic |  |
| 29236 | Expedient | 疾風怒濤の計 |  | 30s |  | Expedience, Desperate Measures, Recitation | Expedience, Desperate Measures |  |
| 29237 | Summon Seraph | サモン・セラフィム |  | 60s |  | Summon Seraph |  | defensive |
| 29716 | Chain Stratagem | 連環計 |  | 20s |  |  | Chain Stratagem |  |
| 41500 | Seraphic Halo | セラフィックヘイロー |  | 2.5s | 9000 |  |  |  |
| 41501 | Accession | アクセッション |  | 20s |  | Consolation | Consolation |  |
| 41502 | Seraphism | セラフィズム |  | 10s |  | Recitation, Seraph Flight, Seraphism | Seraph Flight | limit break |

### NIN

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29500 | Spinning Edge | 双刃旋 |  | 2.5s | 5000 |  |  |  |
| 29501 | Gust Slash | 風断ち |  | 2.5s | 6000 |  |  |  |
| 29502 | Aeolian Edge | 旋風刃 |  | 2.5s | 7000 |  |  |  |
| 29503 | Assassinate | 終撃 |  | 2.5s | 12000 |  |  |  |
| 29504 | Goka Mekkyaku | 劫火滅却の術 |  | 2.5s | 5000 | Sealed Goka Mekkyaku | Goka Mekkyaku |  |
| 29505 | Fuma Shuriken | 風魔手裏剣 |  | 10s | 8000 |  |  |  |
| 29506 | Hyosho Ranryu | 氷晶乱流の術 |  | 2.5s | 18000 | Sealed Hyosho Ranryu |  |  |
| 29507 | Three Mudra | 三印自在 |  | 15s |  | Three Mudra |  |  |
| 29508 | Meisui | 命水 |  | 2.5s |  | Meisui, Sealed Meisui | Meisui | defensive |
| 29510 | Forked Raiju | 月影雷獣爪 |  | 2.5s | 6000 | Sealed Forked Raiju, Fleeting Raiju Ready | Stun |  |
| 29511 | Bunshin | 分身の術 |  | 30s |  | Bunshin, Shade Shift |  |  |
| 29512 | Huton | 風遁の術 |  | 2.5s |  | Huton, Sealed Huton |  | defensive |
| 29513 | Shukuchi | 縮地 |  | 20s |  | Hidden |  |  |
| 29514 | Doton | 土遁の術 |  | 2.5s |  | Doton, Sealed Doton |  | defensive |
| 29515 | Seiton Tenchu | 星遁天誅 |  | 10s | 12243 |  |  | limit break |
| 29516 | Seiton Tenchu | 星遁天誅 |  | 1s | 12000 |  |  | limit break |
| 29559 | Hollow Nozuchi | 幻影野槌 |  |  | 3000 |  | Heavy |  |
| 29707 | Fleeting Raiju | 月影雷獣牙 |  | 2.5s | 6000 |  | Stun |  |
| 41451 | Dokumori | 毒盛の術 |  | 24s | 2000 | Zesho Meppo Ready | Dokumori |  |
| 41452 | Zesho Meppo | 是生滅法 |  | 2.5s | 2750 |  |  |  |

### MCH

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29402 | Blast Charge | チャージブラスト | 1.5s | 2.5s | 6000 | Heat |  |  |
| 29403 | Heat Blast | ヒートブラスト |  | 1.5s |  |  |  |  |
| 29404 | Scattergun | スキャッターガン |  | 16s | 15102 |  |  |  |
| 29405 | Drill | ドリル |  | 10s | 19872 |  |  |  |
| 29406 | Bioblaster | バイオブラスト |  | 10s | 4048 |  | Bioblaster |  |
| 29407 | Air Anchor | エアアンカー |  | 10s | 10800 |  | Stun, Bind |  |
| 29408 | Chain Saw | 回転のこぎり |  | 10s | 12000 |  | Chain Saw |  |
| 29409 | Wildfire | ワイルドファイア |  | 24s |  | Wildfire | Wildfire |  |
| 29410 | Wildfire | ワイルドファイア |  |  | 9000 |  |  |  |
| 29411 | Wildfire | ワイルドファイア |  |  | 18000 |  |  |  |
| 29412 | Bishop Autoturret | オートタレット・ビショップ |  | 30s |  | Bishop Active |  |  |
| 29414 | Analysis | アナライズ |  | 20s |  | Analysis |  |  |
| 29415 | Marksman's Spite | 魔弾の射手 |  | 10s | 40000 |  |  | limit break |
| 41468 | Blazing Shot | ブレイズショット |  | 1.5s | 8000 |  |  |  |
| 41469 | Full Metal Field | フルメタルバースト |  | 30s | 13500 | Overheated |  |  |
| 41470 | Detonator | デトネーター |  | 1s |  |  |  |  |

### DRK

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29085 | Hard Slash | ヘヴィスラッシュ |  | 2.5s | 5000 |  |  |  |
| 29086 | Syphon Strike | サイフォンストライク |  | 2.5s | 6000 |  |  |  |
| 29087 | Souleater | ソウルイーター |  | 2.5s | 7000 |  |  |  |
| 29088 | Bloodspiller | ブラッドスピラー |  | 2.5s |  |  |  |  |
| 29091 | Shadowbringer | シャドウブリンガー |  | 1s | 6000 | Blackblood |  |  |
| 29092 | Plunge | プランジカット |  | 12s | 2000 |  | Sole Survivor |  |
| 29093 | the Blackest Night | ブラックナイト |  | 16s |  | Blackest Night | Blackest Night | defensive |
| 29094 | Salted Earth | ソルトアース |  | 28s |  | Salted Earth |  |  |
| 29095 | Salt and Darkness | ソルト・アンド・ダーク |  | 10s |  |  |  |  |
| 29096 | Salt and Darkness | ソルト・アンド・ダーク |  |  | 6000 |  | Bind |  |
| 29097 | Eventide | イーブンタイド |  | 10s | 14018 | Blackblood, Undead Redemption, Scorn |  | limit break |
| 29738 | Shadowbringer | シャドウブリンガー |  | 1s | 6000 | Blackblood |  |  |
| 41434 | Scarlet Delirium | レッドデリリアム |  | 2.5s | 6949 | Comeuppance Ready |  |  |
| 41435 | Comeuppance | カマパンス |  | 2.5s | 8378 | Torcleaver Ready |  |  |
| 41436 | Torcleaver | トアクリーバー |  | 2.5s | 9796 |  |  |  |
| 41437 | Disesteem | ディセスティーム |  | 2.5s | 16000 |  |  |  |
| 41438 | Impalement | インペイルメント |  | 14s | 7276 |  |  |  |

### AST

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29242 | Fall Malefic | フォールマレフィク | 1.5s | 2.5s | 6000 |  |  |  |
| 29243 | Aspected Benefic | アスペクト・ベネフィク |  | 12s |  | Diurnal Benefic | Diurnal Benefic |  |
| 29244 | Gravity II | グラビラ |  | 16s | 8000 |  | Heavy |  |
| 29245 | Double Cast | ダブルキャスト |  | 12s |  |  |  |  |
| 29246 | Fall Malefic | フォールマレフィク |  | 12s | 6000 |  |  |  |
| 29247 | Aspected Benefic | アスペクト・ベネフィク |  | 12s |  | Nocturnal Benefic | Nocturnal Benefic |  |
| 29248 | Gravity II | グラビラ |  | 12s | 8000 |  | Bind |  |
| 29253 | Macrocosmos | マクロコスモス |  | 30s | 10000 | Macrocosmos | Macrocosmos | defensive |
| 29254 | Microcosmos | ミクロコスモス |  | 1s |  |  |  |  |
| 29255 | Celestial River | 星河一天 |  | 10s |  | Celestial River, Divining | Celestial River, Celestial Tide | limit break |
| 41503 | Minor Arcana | マイナーアルカナ |  | 20s |  | Lady of Crowns, Lord of Crowns |  |  |
| 41504 | Lady of Crowns | クラウンレディ |  | 1s |  | Lady of Crowns | Lady of Crowns |  |
| 41505 | Lord of Crowns | クラウンロード |  | 1s | 6000 |  | Lord of Crowns |  |
| 41506 | Epicycle | エピサイクル |  | 24s |  | Epicycle, Retrograde Ready |  |  |
| 41507 | Retrograde | レトログレード |  | 1s |  |  |  |  |
| 41508 | Oracle | オラクル |  | 1s | 7290 |  | Stun |  |

### SAM

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29523 | Yukikaze | 雪風 |  | 2.5s | 6000 |  |  |  |
| 29524 | Gekko | 月光 |  | 2.5s | 6000 |  |  |  |
| 29525 | Kasha | 花車 |  | 2.5s | 6000 |  |  |  |
| 29526 | Hyosetsu | 氷雪 |  | 2s | 6000 |  | Bind |  |
| 29527 | Mangetsu | 満月 |  | 2s | 8000 |  |  |  |
| 29528 | Oka | 桜花 |  | 2s | 8000 |  |  |  |
| 29530 | Ogi Namikiri | 奥義波切 | 1.5s | 16s | 9979 | Ogi Namikiri |  |  |
| 29531 | Kaeshi: Namikiri | 返し波切 |  | 2.5s | 10323 | Kaeshi: Namikiri |  |  |
| 29532 | Hissatsu: Soten | 必殺剣・早天 |  | 10s | 3000 | Kaiten |  |  |
| 29533 | Hissatsu: Chiten | 必殺剣・地天 |  | 24s |  | Chiten, Zanshin Ready |  | defensive |
| 29535 | Mineuchi | 峰打ち |  | 16s | 2000 |  | Stun, Debana |  |
| 29536 | Meikyo Shisui | 明鏡止水 |  | 20s |  | Meikyo Shisui, Tendo Setsugekka Ready |  | defensive |
| 29537 | Zantetsuken | 斬鉄剣 |  | 10s | 54000 |  |  | limit break |
| 41454 | Tendo Setsugekka | 天道雪月花 | 1.5s | 2.5s | 10000 |  |  |  |
| 41455 | Tendo Kaeshi Setsugekka | 天道返し雪月花 |  | 2.5s | 10000 |  |  |  |
| 41577 | Zanshin | 残心 |  | 1s | 6300 |  |  |  |

### RDM

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29699 | Corps-a-corps | コル・ア・コル |  | 16s | 3150 |  | Monomachy |  |
| 29700 | Displacement | デプラスマン |  | 16s | 3240 | Displacement |  |  |
| 41486 | Jolt III | ジョルガ | 1.5s | 2.5s | 6000 | Dualcast |  |  |
| 41487 | Grand Impact | ノーブルインパクト |  | 2.5s | 6000 |  |  |  |
| 41488 | Enchanted Riposte | エンリポスト |  | 16s | 5696 | Enchanted Riposte |  |  |
| 41489 | Enchanted Zwerchhau | エンツヴェルクハウ |  | 1.5s | 6600 | Enchanted Zwerchhau |  |  |
| 41490 | Enchanted Redoublement | エンルドゥブルマン |  | 2.5s | 7560 | Enchanted Redoublement |  |  |
| 41491 | Scorch | スコーチ |  | 2.5s | 8464 |  | Scorch |  |
| 41492 | Resolution | レゾリューション |  | 20s | 8000 |  | Silence |  |
| 41493 | Vice of Thorns | ブライヤー・クロゼ |  | 1s | 4149 |  | Stun |  |
| 41494 | Embolden | エンボルデン |  | 24s |  | Embolden, Prefulgence Ready | Embolden |  |
| 41495 | Prefulgence | プリフルジェンス |  | 2.5s | 10800 |  |  |  |
| 41496 | Forte | フォルテ |  | 20s |  | Forte |  | defensive |
| 41498 | Southern Cross | サザンクロス |  | 10s | 12600 |  |  | limit break |

### GNB

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29098 | Keen Edge | キーンエッジ |  | 2.5s | 5250 |  |  |  |
| 29099 | Brutal Shell | ブルータルシェル |  | 2.5s | 6534 |  |  |  |
| 29100 | Solid Barrel | ソリッドバレル |  | 2.5s | 7350 |  |  |  |
| 29101 | Burst Strike | バーストストライク |  | 2.5s | 8400 | Ready to Blast |  |  |
| 29102 | Gnashing Fang | ビートファング |  | 16s | 7567 | Ready to Rip |  |  |
| 29103 | Savage Claw | サベッジクロウ |  | 2.5s | 8400 | Ready to Tear |  |  |
| 29104 | Wicked Talon | ウィケッドタロン |  | 2.5s | 9108 | Ready to Gouge |  |  |
| 29106 | Continuation | コンティニュエーション |  | 1s |  |  |  |  |
| 29107 | Hypervelocity | ハイパーヴェロシティ |  | 1s | 4200 | Hypervelocity |  |  |
| 29108 | Jugular Rip | ジャギュラーリップ |  | 1s | 4364 | Jugular Rip |  |  |
| 29109 | Abdomen Tear | アブドメンテアー |  | 1s | 4356 | Abdomen Tear |  |  |
| 29110 | Eye Gouge | アイガウジ |  | 1s | 4251 | Eye Gouge |  |  |
| 29123 | Rough Divide | ラフディバイド |  | 14s | 2000 | No Mercy |  |  |
| 29128 | Blasting Zone | ブラスティングゾーン |  | 16s | 8800 |  |  |  |
| 29130 | Relentless Rush | 連続剣 |  | 10s |  | Relentless Rush |  | limit break |
| 29131 | Terminal Trigger | フィニッシュトリガー |  | 1s | 13200 |  | Stun | limit break |
| 29469 | Terminal Trigger | フィニッシュトリガー |  | 1s |  |  |  | limit break |
| 29557 | Relentless Rush | 連続剣 |  |  | 4950 |  | Relentless Shrapnel |  |
| 41442 | Fated Brand | フェイテッドブランド |  | 1s | 4251 | Fated Brand | Heavy |  |
| 41443 | Heart of Corundum | ハート・オブ・コランダム |  | 20s |  | Heart of Corundum, Catharsis of Corundum | Heart of Corundum, Catharsis of Corundum | defensive |
| 41511 | Fated Circle | フェイテッドサークル |  | 20s | 8483 | Nebula, Ready to Raze |  |  |

### DNC

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29416 | Cascade | カスケード |  | 2.5s | 5000 |  |  |  |
| 29417 | Fountain | ファウンテン |  | 2.5s | 7000 |  |  |  |
| 29418 | Reverse Cascade | リバースカスケード |  | 2.5s | 7000 | Bladecatcher |  |  |
| 29419 | Fountainfall | ファウンテンフォール |  | 2.5s | 9000 | Bladecatcher |  |  |
| 29420 | Saber Dance | 剣の舞い |  | 2.5s | 12000 |  |  |  |
| 29421 | Starfall Dance | 流星の舞い |  | 20s | 12000 | Starfall Dance |  |  |
| 29422 | Honing Dance | 刃の舞い |  | 20s |  | Honing Dance |  |  |
| 29423 | Honing Ovation | 刃の舞い【終】 |  | 2.5s | 2310 |  |  |  |
| 29424 | Honing Ovation | 刃の舞い【終】 |  | 2.5s | 3300 | Honing Ovation | Honing Ovation |  |
| 29425 | Honing Ovation | 刃の舞い【終】 |  | 2.5s | 4500 |  |  |  |
| 29426 | Honing Ovation | 刃の舞い【終】 |  | 2.5s | 5801 | Honing Ovation | Honing Ovation |  |
| 29427 | Honing Ovation | 刃の舞い【終】 |  | 2.5s | 8000 | Honing Ovation | Honing Ovation |  |
| 29428 | Fan Dance | 扇の舞い |  | 20s | 6000 | Fan Dance |  | defensive |
| 29429 | Curing Waltz | 癒やしのワルツ |  | 20s |  |  |  | defensive |
| 29430 | En Avant | アン・アヴァン |  | 10s |  | En Avant |  |  |
| 29431 | Closed Position | クローズドポジション |  | 1s |  | Closed Position | Dance Partner |  |
| 29432 | Contradance | コントラダンス |  | 10s |  |  | Seduced | limit break |
| 29470 | Honing Ovation | 刃の舞い【終】 |  | 2.5s |  |  |  |  |
| 29558 | Honing Dance | 刃の舞い |  |  | 4500 | Acclaim |  |  |
| 41472 | Dance of the Dawn | 暁の舞い |  | 2.5s | 16000 | Dance of the Dawn |  |  |

### RPR

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29538 | Slice | スライス |  | 2.5s | 5000 |  |  |  |
| 29539 | Waxing Slice | ワクシングスライス |  | 2.5s | 6000 |  |  |  |
| 29540 | Infernal Slice | インファナルスライス |  | 2.5s | 7000 |  |  |  |
| 29543 | Void Reaping | ヴォイドリーパー |  | 1.5s | 12000 | Ripe for Reaping |  |  |
| 29544 | Cross Reaping | クロスリーパー |  | 1.5s | 12000 |  |  |  |
| 29545 | Harvest Moon | ハーベストムーン |  | 16s | 9200 |  |  |  |
| 29546 | Plentiful Harvest | プレンティフルハーベスト |  | 60s | 14700 |  |  |  |
| 29547 | Grim Swathe | シーフスウェーズ |  | 12s | 4000 | Executioner's Guillotine Ready | Heavy |  |
| 29548 | Lemure's Slice | レムールサイズ |  | 20s | 6000 |  | Bind |  |
| 29549 | Death Warrant | デスワラント |  | 24s |  | Death Warrant | Death Warrant |  |
| 29550 | Hell's Ingress | ヘルズイングレス |  | 10s |  | Threshold, Hell's Ingress |  |  |
| 29551 | Regress | リターン |  | 1s |  |  |  |  |
| 29552 | Arcane Crest | アルケインクレスト |  | 20s |  | Crest of Time Borrowed |  | defensive |
| 29553 | Tenebrae Lemurum | レムール・テネブレー |  | 10s |  |  | Hysteria | limit break |
| 29554 | Communio | コムニオ | 1.5s | 2.5s | 16000 | Perfectio Parata |  |  |
| 29603 | Death Warrant | デスワラント |  |  | 8310 |  |  |  |
| 41456 | Executioner's Guillotine | エクスギロティン |  | 2.5s | 8000 | Immortal Sacrifice |  |  |
| 41457 | Fate Sealed | フェイトシール |  | 2s |  |  |  |  |
| 41458 | Perfectio | ペルフェクティオ |  | 2.5s | 12000 |  |  |  |

### SGE

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29256 | Dosis III | ドシスIII | 1.5s | 2.5s | 6300 |  |  |  |
| 29257 | Eukrasian Dosis III | エウクラシア・ドシスIII |  | 1.5s |  |  | Eukrasian Dosis III |  |
| 29258 | Eukrasia | エウクラシア |  | 12s |  | Eukrasia |  |  |
| 29259 | Phlegma III | フレグマIII |  | 15s | 10000 |  | Bind |  |
| 29260 | Pneuma | プネウマ | 1.5s | 28s | 12000 |  |  |  |
| 29261 | Icarus | イカロス |  | 10s |  |  |  |  |
| 29262 | Toxikon | トキシコン |  | 15s | 2000 |  | Toxikon |  |
| 29263 | Toxikon II | トキシコンII |  | 1s | 7360 |  | Toxikon |  |
| 29264 | Kardia | カルディア |  | 1s |  | Kardia, Kardion | Kardion |  |
| 29265 | カルディア | カルディア |  |  |  |  |  |  |
| 29266 | Mesotes | メソテース |  | 10s |  | Mesotes |  | limit break |
| 29267 | Mesotes | メソテース |  | 20s |  | Mesotes |  | limit break |
| 41658 | Psyche | プシュケー |  | 2.5s | 12000 |  |  |  |

### VPR

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39157 | Steel Fangs | 壱の牙【咬創】 |  | 2.5s | 5000 |  |  |  |
| 39158 | Piercing Fangs | 壱の牙【切創】 |  | 2.5s | 5000 |  |  |  |
| 39159 | Hunter's Sting | 弐の牙【猛襲】 |  | 2.5s | 6000 |  |  |  |
| 39160 | Swiftskin's Sting | 弐の牙【疾速】 |  | 2.5s | 6000 |  |  |  |
| 39161 | Barbarous Bite | 参の牙【咬撃】 |  | 2.5s | 7000 |  |  |  |
| 39163 | Ravenous Bite | 参の牙【噛砕】 |  | 2.5s | 7000 |  |  |  |
| 39166 | Bloodcoil | 壱の蛇【血宴】 |  | 10s | 10000 |  |  |  |
| 39167 | Sanguine Feast | 弐の蛇【血宴】 |  | 2.5s | 10000 |  |  |  |
| 39168 | Uncoiled Fury | 飛蛇の尾 |  | 20s | 8000 |  |  |  |
| 39169 | First Generation | 祖霊の牙【壱】 |  | 1.5s | 8678 |  |  |  |
| 39170 | Second Generation | 祖霊の牙【弐】 |  | 1.5s | 8100 |  |  |  |
| 39171 | Third Generation | 祖霊の牙【参】 |  | 1.5s | 8500 |  |  |  |
| 39172 | Fourth Generation | 祖霊の牙【肆】 |  | 1.5s | 8400 |  |  |  |
| 39173 | Ouroboros | 祖霊の大蛇牙 |  | 2.5s | 12000 |  |  |  |
| 39174 | Death Rattle | 蛇尾撃 |  | 1s | 4000 |  |  |  |
| 39175 | Twinfang Bite | 双牙連撃 |  | 1s | 4000 |  |  |  |
| 39176 | Twinblood Bite | 双牙乱撃 |  | 1s | 4000 |  |  |  |
| 39177 | Uncoiled Twinfang | 飛蛇連尾撃 |  | 0.7s | 4000 |  |  |  |
| 39178 | Uncoiled Twinblood | 飛蛇乱尾撃 |  | 0.7s | 4000 |  |  |  |
| 39179 | First Legacy | 祖霊の蛇【壱】 |  | 1s | 4449 |  |  |  |
| 39180 | Second Legacy | 祖霊の蛇【弐】 |  | 1s | 4500 |  |  |  |
| 39181 | Third Legacy | 祖霊の蛇【参】 |  | 1s | 4400 |  |  |  |
| 39182 | Fourth Legacy | 祖霊の蛇【肆】 |  | 1s | 4400 |  |  |  |
| 39183 | Serpent's Tail | 追の牙 |  | 1s |  |  |  |  |
| 39184 | Slither | 蛇行 |  | 12s |  | Slither |  |  |
| 39185 | Snake Scales | 蛇鱗術 |  | 30s |  | Hardened Scales, Armored Scales |  | defensive |
| 39186 | Backlash | 蛇鱗撃 |  | 2s |  |  |  |  |
| 39187 | Backlash | 蛇鱗撃 |  | 2s | 12000 |  |  |  |
| 39188 | Furious Backlash | 血気蛇鱗撃 |  | 2s | 12390 |  |  |  |
| 39189 | Rattling Coil | 飛蛇の魂 |  | 45s |  |  |  |  |
| 39190 | World-swallower | 大空喰らう蛇 |  | 10s | 15000 |  | Heavy, Noxious Gnash | limit break |

### PCT

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 39191 | Fire in Red | レッドファイア |  | 2.5s | 5103 | Aetherhues |  |  |
| 39192 | Aero in Green | グリーンエアロ |  | 2.5s | 6300 | Aetherhues II |  |  |
| 39193 | Water in Blue | ブルーウォータ |  | 2.5s | 7084 |  |  |  |
| 39194 | Blizzard in Cyan | シアンブリザド | 1.5s | 2.5s | 7000 | Aetherhues |  |  |
| 39195 | Stone in Yellow | イエローストーン | 1.5s | 2.5s | 8400 | Aetherhues II |  |  |
| 39196 | Thunder in Magenta | マゼンタサンダー | 1.5s | 2.5s | 9000 |  |  |  |
| 39198 | Holy in White | ホワイトホーリー |  | 15s | 9000 |  |  |  |
| 39199 | Comet in Black | ブラックコメット |  | 15s | 12600 |  |  |  |
| 39200 | Pom Motif | ピクトポンポン | 1.8s | 2.8s |  | Pom Motif |  |  |
| 39201 | Wing Motif | ピクトウィング | 1.8s | 2.8s |  | Wing Motif |  |  |
| 39202 | Claw Motif | ピクトクロー | 1.8s | 2.8s |  | Claw Motif |  |  |
| 39203 | Maw Motif | ピクトファング | 1.8s | 2.8s |  | Maw Motif |  |  |
| 39204 | Creature Motif | ピクトアニマル | 1.8s | 2.8s |  |  |  |  |
| 39205 | Pom Muse | イマジンポンポン |  | 15s | 9600 | Pom Muse, Wing Sketch |  |  |
| 39206 | Winged Muse | イマジンウィング |  | 15s | 8400 | Moogle Portrait, Winged Muse, Claw Sketch |  |  |
| 39207 | Clawed Muse | イマジンクロー |  | 15s | 8000 | Maw Sketch | Clawed Muse |  |
| 39208 | Fanged Muse | イマジンファング |  | 15s | 8000 | Madeen Portrait, Pom Sketch | Fanged Muse |  |
| 39209 | Living Muse | イマジンアニマル |  | 15s |  |  |  |  |
| 39210 | Smudge | スマッジ |  | 15s |  | Smudge, Quick Sketch |  |  |
| 39211 | Tempera Coat | テンペラコート |  | 20s |  | Tempera Coat |  | defensive |
| 39212 | Tempera Grassa | テンペラグラッサ |  | 2s |  | Tempera Grassa | Tempera Grassa | defensive |
| 39213 | Subtractive Palette | サブトラクティブパレット |  | 1s |  | Subtractive Palette |  |  |
| 39214 | Release Subtractive Palette | サブトラクティブパレット解除 |  | 1s |  |  |  |  |
| 39215 | Advent of Chocobastion | ウォール・オブ・ファット |  | 10s |  | Advent of Chocobastion, Starstruck |  | limit break |
| 39216 | Star Prism | スタープリズム |  | 2.5s | 16000 |  |  |  |
| 39217 | Star Prism | スタープリズム |  |  |  | Star Prism | Star Prism |  |
| 39782 | Mog of the Ages | モーグリストリーム |  | 2.5s | 14000 |  | Silence |  |
| 39783 | Retribution of the Madeen | マディーンレトリビューション |  | 2.5s | 14000 |  | Stun |  |

### Follow-ups, pets, map events and role actions

The role actions (43243 to 43259 and 43291) can't be used in CC.

| ID | Action | Japanese | Cast | Recast | Usual damage | Status on self | Status on target | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 18923 | Throwing Dagger | 投刃 |  |  |  |  |  |  |
| 18924 | Death Blossom | 血花五月雨 |  |  |  |  |  |  |
| 18925 | Hakke Mujinsatsu | 八卦無刃殺 |  |  |  |  |  |  |
| 28725 | Elemental Impact | 着弾 | 3s |  | 27000 |  |  |  |
| 28726 | Self-destruct | 自爆 | 3s |  | 30000 |  |  |  |
| 28727 | Turbulence | 乱気流 |  |  |  |  |  |  |
| 28728 | Turbulence | 乱気流 |  |  |  |  |  |  |
| 28729 | Biting Wind | 烈風 |  |  | 15000 |  |  |  |
| 29089 | ●アビサルドレイン | ●アビサルドレイン |  | 2.5s |  |  |  |  |
| 29090 | ●漆黒の剣 | ●漆黒の剣 |  | 1s |  |  |  |  |
| 29124 | Draw and Junction | ブラッドドロー |  | 24s |  |  |  |  |
| 29240 | Seraphic Veil | セラフィックヴェール |  | 2.5s |  |  | Seraphic Veil |  |
| 29241 | Consolation | コンソレイション |  | 20s |  |  |  |  |
| 29413 | Aether Mortar | エーテルモーター | 1s | 1s | 8000 |  | Aether Mortar |  |
| 29517 | Spinning Edge | 双刃旋 |  |  | 5000 |  |  |  |
| 29518 | Gust Slash | 風断ち |  |  | 5000 |  |  |  |
| 29519 | Aeolian Edge | 旋風刃 |  |  | 5000 |  |  |  |
| 29520 | Assassinate | 終撃 |  |  | 5000 |  |  |  |
| 29521 | Fuma Shuriken | 風魔手裏剣 |  |  | 2500 |  |  |  |
| 29522 | Forked Raiju | 月影雷獣爪 |  |  | 5000 |  |  |  |
| 29534 | Chiten-gaeshi | 地天返し |  |  |  |  |  |  |
| 29675 | Megaflare | メガフレア |  | 1s | 19440 |  |  | limit break |
| 29676 | Wyrmwave | ウィルムウェーブ |  | 2.5s | 8000 |  |  |  |
| 29680 | Everlasting Flight | 不死鳥の翼 |  | 1s |  |  |  | limit break |
| 29681 | Scarlet Flame | 火焔 |  | 2.5s | 4000 |  |  |  |
| 29706 | Pneuma | プネウマ |  |  |  | Haima, Haimatinon | Haima, Haimatinon |  |
| 29708 | Fleeting Raiju | 月影雷獣牙 |  |  | 5000 |  |  |  |
| 32364 | Tatami Twist | 畳返し |  |  | 30000 |  |  |  |
| 32365 | Tsujigiri | からくり辻斬 | 3s |  | 99998 |  |  |  |
| 32366 | Onmyojutsu | からくり陰陽術 | 3s |  |  |  |  |  |
| 32367 | Well Paid | 心づけ |  |  |  |  |  |  |
| 35751 | Devour | 捕食 | 7s |  |  |  |  |  |
| 35752 | 100,000 Needles | 針十万本 | 5s |  |  |  |  |  |
| 35753 | Therapeutic Needles | 鍼十万本 | 5s |  |  |  |  |  |
| 35754 | Landslip | 地滑り | 5s |  |  |  | Down for the Count |  |
| 35755 | Sandpearl Shroud | 砂漠の光 | 3s |  |  |  |  |  |
| 35756 | Geyser | 噴出 |  |  |  |  |  |  |
| 41453 | Zesho Meppo | 是生滅法 |  |  | 2700 |  |  |  |
| 43243 | Rampage | ランページ |  | 45s |  |  |  | not in CC |
| 43244 | Rampart | ランパート |  | 60s |  |  |  | not in CC |
| 43245 | Full Swing | フルスイング |  | 30s |  |  |  | not in CC |
| 43246 | Bloodbath | ブラッドバス |  | 45s |  |  |  | not in CC |
| 43247 | Swift | スウィフト |  | 30s |  |  |  | not in CC |
| 43248 | Smite | スマイト |  | 15s |  |  |  | not in CC |
| 43249 | Dervish | スピードスター |  | 45s |  |  |  | not in CC |
| 43250 | Bravery | ブレイブ |  | 30s |  |  |  | not in CC |
| 43251 | Eagle Eye Shot | イーグルアイ |  | 15s |  |  |  | not in CC |
| 43252 | Comet | コメット | 2.5s | 45s |  |  |  | not in CC |
| 43254 | Rust | ダルウェポン |  | 30s |  |  |  | not in CC |
| 43255 | Haelan | ヒール |  | 2.5s |  |  |  | not in CC |
| 43256 | Stoneskin II | ストンラスキン |  | 30s |  |  |  | not in CC |
| 43257 | Diabrosis | ディアブロシス |  | 45s |  |  |  | not in CC |
| 43259 | PvP Role Action | PvPロールアクション |  |  |  |  |  | not in CC |
| 43291 | Phantom Dart | ファントムダート |  | 15s |  |  |  | not in CC |
