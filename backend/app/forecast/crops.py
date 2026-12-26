"""Typical harvest, cost and support price for each crop. Update once a year, when new MSPs come out.

Where the numbers come from:
- Yield: all-India averages for 2024-25, "Agricultural Statistics at a Glance 2024-25" (Ministry of
  Agriculture). Fruit = production / area from its table 2.47. Moong is 2025-26 (3rd advance
  estimate, via indianagri.com) and urad 2022-23, as that book has no table for them.
- Cost and MSP: the government's figures for Kharif 2026-27 (rice, maize, tur, moong, urad, cotton),
  Rabi 2027-28 (gram, lentil) and jute 2026-27. "Cost" is A2+FL: everything the farmer pays for plus
  the family's own labour, but not rent for their own land. Jute's cost is worked out from the announced
  61.8% return over cost.
- No cost = no reliable national figure. The farmer types their own; we never guess one.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class CropFacts:
    yield_q_per_ha: float | None  # quintals (100 kg) per hectare, in the form it's sold at the mandi
    commodities: tuple[str, ...] = ()  # its names in the mandi price data
    cost_per_q: int | None = None  # ₹ per quintal
    msp: int | None = None  # ₹ per quintal, the government's minimum support price
    slow: bool = False  # trees and vines: a few years before the first full harvest


CROPS: dict[str, CropFacts] = {
    # Official yield is milled rice (2,929 kg); farmers sell paddy, and 100 kg of paddy gives about 67 kg.
    "rice": CropFacts(43.7, ("Paddy(Common)", "Paddy(Dhan)(Common)"), 1627, 2441),
    "maize": CropFacts(35.9, ("Maize",), 1544, 2410),
    "chickpea": CropFacts(12.2, ("Bengal Gram(Gram)(Whole)",), 3751, 5958),
    "pigeonpeas": CropFacts(8.4, ("Red gram/Arhar/Tur(whole)", "Arhar (Tur/Red Gram)(Whole)"), 5496, 8450),
    "mungbean": CropFacts(7.3, ("Green Gram(Moong)(Whole)", "Green Gram (Moong)(Whole)"), 5438, 8780),
    "blackgram": CropFacts(6.6, ("Black Gram(Urd Beans)(Whole)", "Black Gram (Urd Beans)(Whole)"), 5418, 8200),
    "lentil": CropFacts(9.7, ("Lentil(Masur)(Whole)", "Lentil (Masur)(Whole)"), 3854, 7390),
    # Official yield is lint (440 kg); farmers sell raw cotton (kapas), which is about 34% lint.
    "cotton": CropFacts(12.9, ("Cotton",), 5511, 8267),
    "jute": CropFacts(27.6, ("Jute",), 3662, 5925),
    "banana": CropFacts(428.5, ("Banana",)),
    "papaya": CropFacts(391, ("Papaya",)),
    "watermelon": CropFacts(290.7, ("Water Melon",)),
    "muskmelon": CropFacts(216.2, ("Karbuja(Musk Melon)",)),
    "apple": CropFacts(87.9, ("Apple",), slow=True),
    "coconut": CropFacts(64.4, ("Coconut",), slow=True),
    "grapes": CropFacts(203.7, ("Grapes",), slow=True),
    "mango": CropFacts(96.7, ("Mango", "Mango(Raw-Ripe)", "Mango (Raw-Ripe)"), slow=True),
    "orange": CropFacts(135.8, ("Orange",), slow=True),
    "pomegranate": CropFacts(122.5, ("Pomegranate",), slow=True),
    # Coffee: sold in several forms, and the price data doesn't say which, so yield × price would be wrong.
    "coffee": CropFacts(None, slow=True),
    # No reliable national yield or mandi price for these two.
    "kidneybeans": CropFacts(None),
    "mothbeans": CropFacts(None),
}
