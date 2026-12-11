/* Reference coordinates, not administrative boundaries or exact rail tracks. */
window.TOKYO = {
  tripReferences: [
    { name: "Gora (Hakone)", context: "Coming from", point: [35.25064, 139.04822], description: "Gora Station, our reference point in Hakone. Direction only, not a travel route." },
    { name: "Narita Airport", context: "Flying out", point: [35.76858, 140.388714], description: "Narita International Airport (NRT). General airport location, not a specific terminal or travel route." }
  ],
  areas: [
    { name: "Shinjuku", icon: "shopping", center: [35.6938, 139.7005], radius: 1150, color: "#b76846", description: "A busy west-side hub: shopping, food, skyscrapers, and a huge station with many rail connections." },
    { name: "Ikebukuro", icon: "playground", center: [35.7295, 139.7109], radius: 1000, color: "#8a70aa", description: "A northwestern hub for shopping, entertainment, and connections across the city." },
    { name: "Shibuya", icon: "shopping", center: [35.6595, 139.7005], radius: 1050, color: "#c47483", description: "The famous crossing, shops, cafes, and lively streets on the southwest side of central Tokyo." },
    { name: "Odaiba", icon: "playground", center: [35.6267, 139.7753], radius: 1550, color: "#4b8fa6", description: "Waterfront space, bay views, and large attractions. Reach it by other lines, not the Yamanote directly." },
    { name: "Asakusa", icon: "temple", center: [35.7120, 139.7963], radius: 950, color: "#bc8a39", description: "Senso-ji and traditional shopping streets near the Sumida River. Not directly on the Yamanote." },
    { name: "Ginza", icon: "shopping", center: [35.6717, 139.7650], radius: 850, color: "#87944b", description: "Department stores, dining, and elegant shopping streets. Yurakucho is a nearby Yamanote stop." },
    { name: "Ueno", icon: "museum", center: [35.7146, 139.7732], radius: 1000, color: "#418a78", description: "A large park, museums, Ameyoko market, and a useful northeast-side rail hub." }
  ],
  // Clockwise station order. Straight segments deliberately avoid implying track accuracy.
  stations: [
    { name: "Tokyo", point: [35.6812, 139.7671] },
    { name: "Yurakucho", point: [35.6751, 139.7633] },
    { name: "Shimbashi", point: [35.6662, 139.7586] },
    { name: "Hamamatsucho", point: [35.6554, 139.7571] },
    { name: "Tamachi", point: [35.6457, 139.7476] },
    { name: "Takanawa Gateway", point: [35.6355, 139.7407] },
    { name: "Shinagawa", point: [35.6285, 139.7388] },
    { name: "Osaki", point: [35.6197, 139.7286] },
    { name: "Gotanda", point: [35.6264, 139.7234] },
    { name: "Meguro", point: [35.6339, 139.7158] },
    { name: "Ebisu", point: [35.6467, 139.7101] },
    { name: "Shibuya", point: [35.6580, 139.7016] },
    { name: "Harajuku", point: [35.6702, 139.7027] },
    { name: "Yoyogi", point: [35.6831, 139.7020] },
    { name: "Shinjuku", point: [35.6909, 139.7003] },
    { name: "Shin-Okubo", point: [35.7013, 139.7000] },
    { name: "Takadanobaba", point: [35.7126, 139.7039] },
    { name: "Mejiro", point: [35.7212, 139.7066] },
    { name: "Ikebukuro", point: [35.7295, 139.7109] },
    { name: "Otsuka", point: [35.7314, 139.7286] },
    { name: "Sugamo", point: [35.7334, 139.7395] },
    { name: "Komagome", point: [35.7365, 139.7469] },
    { name: "Tabata", point: [35.7381, 139.7608] },
    { name: "Nishi-Nippori", point: [35.7320, 139.7668] },
    { name: "Nippori", point: [35.7280, 139.7706] },
    { name: "Uguisudani", point: [35.7215, 139.7780] },
    { name: "Ueno", point: [35.7141, 139.7774] },
    { name: "Okachimachi", point: [35.7075, 139.7746] },
    { name: "Akihabara", point: [35.6984, 139.7731] },
    { name: "Kanda", point: [35.6917, 139.7709] }
  ]
};
