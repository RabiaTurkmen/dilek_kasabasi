CREATE TABLE IF NOT EXISTS daily_stats (
  day date NOT NULL,
  metric text NOT NULL CHECK (metric IN ('sayfa_anasayfa','sayfa_agacim','sayfa_defter','sayfa_filmler','sayfa_orman','sayfa_postane','sayfa_somine','agac','hediye','mektup')),
  total bigint NOT NULL,
  PRIMARY KEY(day,metric)
);

CREATE OR REPLACE VIEW gunluk_istatistik AS
SELECT day AS tarih,
  sum(CASE WHEN metric LIKE 'sayfa%' THEN total ELSE 0 END) AS goruntuleme,
  sum(CASE WHEN metric = 'agac' THEN total ELSE 0 END) AS agac,
  sum(CASE WHEN metric = 'hediye' THEN total ELSE 0 END) AS hediye,
  sum(CASE WHEN metric = 'mektup' THEN total ELSE 0 END) AS mektup,
  sum(CASE WHEN metric = 'sayfa_anasayfa' THEN total ELSE 0 END) AS anasayfa,
  sum(CASE WHEN metric = 'sayfa_agacim' THEN total ELSE 0 END) AS agacim,
  sum(CASE WHEN metric = 'sayfa_defter' THEN total ELSE 0 END) AS defter,
  sum(CASE WHEN metric = 'sayfa_filmler' THEN total ELSE 0 END) AS filmler,
  sum(CASE WHEN metric = 'sayfa_orman' THEN total ELSE 0 END) AS orman,
  sum(CASE WHEN metric = 'sayfa_postane' THEN total ELSE 0 END) AS postane,
  sum(CASE WHEN metric = 'sayfa_somine' THEN total ELSE 0 END) AS somine
FROM daily_stats GROUP BY day ORDER BY day DESC;