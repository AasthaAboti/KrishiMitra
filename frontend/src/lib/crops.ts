// Friendly names (with common Indian names) and icons for the 22 crops the model knows.
const CROPS: Record<string, { name: string; icon: string }> = {
  apple: { name: "Apple", icon: "🍎" },
  banana: { name: "Banana", icon: "🍌" },
  blackgram: { name: "Black gram (urad)", icon: "🫘" },
  chickpea: { name: "Chickpea (chana)", icon: "🫘" },
  coconut: { name: "Coconut", icon: "🥥" },
  coffee: { name: "Coffee", icon: "☕" },
  cotton: { name: "Cotton", icon: "☁️" },
  grapes: { name: "Grapes", icon: "🍇" },
  jute: { name: "Jute", icon: "🌿" },
  kidneybeans: { name: "Kidney beans (rajma)", icon: "🫘" },
  lentil: { name: "Lentil (masoor)", icon: "🫘" },
  maize: { name: "Maize", icon: "🌽" },
  mango: { name: "Mango", icon: "🥭" },
  mothbeans: { name: "Moth beans (matki)", icon: "🫘" },
  mungbean: { name: "Mung bean (moong)", icon: "🫛" },
  muskmelon: { name: "Muskmelon", icon: "🍈" },
  orange: { name: "Orange", icon: "🍊" },
  papaya: { name: "Papaya", icon: "🍈" },
  pigeonpeas: { name: "Pigeon peas (tur)", icon: "🫛" },
  pomegranate: { name: "Pomegranate", icon: "🍎" },
  rice: { name: "Rice", icon: "🌾" },
  watermelon: { name: "Watermelon", icon: "🍉" },
};

export function cropName(crop: string): string {
  return CROPS[crop]?.name ?? crop;
}

export function cropIcon(crop: string): string {
  return CROPS[crop]?.icon ?? "🌱";
}
