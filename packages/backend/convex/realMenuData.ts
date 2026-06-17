/**
 * AUTO-GENERATED from the real prod export (cheery-setter-27) by
 * scripts/transform-prod-menu.cjs. Do not edit by hand — re-run the script.
 * Prices are in haléř (Cents). Categories referenced by slug; FK remapped on load.
 */
/* eslint-disable */

export interface RealCategory {
	name: string;
	displayName: string;
	displayNameLocal?: string;
	subtitle?: string;
	sortOrder: number;
	isActive: boolean;
}
export interface RealItem {
	categoryName: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	description?: string;
	price: number;
	sortOrder: number;
	isAvailable: boolean;
	imageUrl?: string;
	itemCode?: string;
	allergenNumbers?: number[];
}
export interface RealSetting {
	key: string;
	value: unknown;
}
export const categories: RealCategory[] = [
  {
    "name": "wontons",
    "displayName": "WONTONS",
    "sortOrder": 7,
    "isActive": true,
    "displayNameLocal": "WONTONY"
  },
  {
    "name": "rice",
    "displayName": "RICE",
    "sortOrder": 6,
    "isActive": true,
    "displayNameLocal": "RÝŽE"
  },
  {
    "name": "noodle-soups",
    "displayName": "NOODLE SOUPS",
    "sortOrder": 2,
    "isActive": true,
    "displayNameLocal": "POLÉVKY S NUDLEMI",
    "subtitle": "Mains / Hlavní jídla"
  },
  {
    "name": "extras",
    "displayName": "EXTRAS",
    "sortOrder": 3,
    "isActive": true,
    "displayNameLocal": "EXTRA"
  },
  {
    "name": "baos-buns",
    "displayName": "BAOS & BUNS",
    "sortOrder": 5,
    "isActive": true,
    "displayNameLocal": "BAO BUCHTY"
  },
  {
    "name": "drinks",
    "displayName": "DRINKS",
    "sortOrder": 4,
    "isActive": true,
    "displayNameLocal": "NÁPOJE"
  },
  {
    "name": "steamed-dumplings",
    "displayName": "STEAMED DUMPLINGS",
    "sortOrder": 1,
    "isActive": true,
    "displayNameLocal": "PARNÍ KNEDLÍČKY",
    "subtitle": "Starters / Předkrmy"
  },
  {
    "name": "specials",
    "displayName": "SPECIALS",
    "displayNameLocal": "SPECIALITY",
    "sortOrder": 8,
    "isActive": true
  },
  {
    "name": "desserts",
    "displayName": "DESSERTS",
    "displayNameLocal": "DEZERTY",
    "sortOrder": 9,
    "isActive": true
  },
  {
    "name": "work-lunch",
    "displayName": "WORK LUNCH",
    "displayNameLocal": "PRACOVNÍ OBĚD",
    "subtitle": "Mon–Fri 11:00–14:00 / Po–Pá",
    "sortOrder": 10,
    "isActive": true
  }
];

export const items: RealItem[] = [
  {
    "categoryName": "extras",
    "name": "Boiled Egg",
    "price": 2900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "+ Vařené vejce"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Rice Noodles with Minced Pork",
    "price": 28900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Rýžové nudle s mletým vepřovým 🐖",
    "nameChinese": "猪肉米线",
    "description": "Thick rice noodles with minced pork, gluten-free",
    "imageUrl": "/images/menu/0659_MQ.webp",
    "allergenNumbers": [
      6
    ]
  },
  {
    "categoryName": "drinks",
    "name": "House-crafted cocktails",
    "price": 8900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Domácí limonáda",
    "imageUrl": "/images/drinks/lemonade.webp"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Braised Beef Brisket",
    "price": 31900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Čerstvé nudle s dušeným hovězím 🐂",
    "nameChinese": "牛腩面",
    "description": "Hand-pulled noodles in rich beef broth with braised brisket",
    "imageUrl": "/images/menu/0625_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Chinese Steamed Chicken Dumplings",
    "price": 19900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Kuřecí knedlíčky se špenátem, kukuřicí a sýrem 🐓",
    "nameChinese": "鸡肉奶酪",
    "description": "Chicken dumplings with spinach, corn and cheese",
    "imageUrl": "/images/menu/0684_MQ.webp",
    "allergenNumbers": [
      1,
      3,
      7
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Red Bean Paste Bun",
    "price": 8900,
    "sortOrder": 6,
    "isAvailable": true,
    "nameLocal": "Bao se sladkou náplní z červených fazolí 🫘",
    "nameChinese": "寿桃豆沙包",
    "description": "Sweet peach-shaped buns with red bean paste",
    "imageUrl": "/images/menu/0795_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "drinks",
    "name": "Soft Drink",
    "price": 6500,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Kofola",
    "imageUrl": "/images/drinks/kofola.webp"
  },
  {
    "categoryName": "drinks",
    "name": "Herbal Tea",
    "price": 8500,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Wang Lao Ji",
    "nameChinese": "王老吉",
    "imageUrl": "/images/drinks/wanglaoji.webp"
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Beef & Onion Dumplings",
    "price": 20900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Hovězí knedlíčky s cibulí 🐂",
    "nameChinese": "牛肉蒸饺",
    "description": "Steamed beef dumplings with onion",
    "imageUrl": "/images/menu/0579_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Chicken",
    "price": 7900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "+ Kuřecí"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Eggplant (Vegetarian)",
    "price": 26900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Lilkové nudle (vegetariánské) 🍆",
    "nameChinese": "茄子素面",
    "description": "Fresh noodles with braised eggplant, vegetarian",
    "imageUrl": "/images/menu/0704_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "baos-buns",
    "name": "Golden Milk",
    "price": 8900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Milk, eggs",
    "imageUrl": "/images/menu/0697_MQ.webp"
  },
  {
    "categoryName": "extras",
    "name": "Pork",
    "price": 6900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "+ Vepřové"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Diced Chicken with Red & Green Peppers Noodles",
    "price": 27900,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Kuřecí nudle s červenou a zelenou paprikou 🐓",
    "nameChinese": "青红椒炒鸡丁",
    "description": "Fresh noodles with diced chicken, red and green peppers",
    "imageUrl": "/images/menu/0723_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Beef",
    "price": 9900,
    "sortOrder": 6,
    "isAvailable": true,
    "nameLocal": "+ Hovězí"
  },
  {
    "categoryName": "extras",
    "name": "Over-Easy Egg",
    "price": 2900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "+ Na měkko"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Chongqing Wanza Noodles",
    "price": 30900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Wangza nudle 🫛",
    "nameChinese": "重庆碗杂面",
    "imageUrl": "/images/menu/0625_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "wontons",
    "name": "Cantonese Wontons",
    "price": 8900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Meat",
    "imageUrl": "/images/menu/0779_MQ.webp"
  },
  {
    "categoryName": "drinks",
    "name": "Beer",
    "price": 7900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "Tsingtao",
    "nameChinese": "青岛啤酒",
    "imageUrl": "/images/drinks/tsingtao.webp"
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Shrimp Dumplings",
    "price": 18900,
    "sortOrder": 1,
    "isAvailable": true,
    "nameLocal": "Krevetové knedlíčky 🦐",
    "nameChinese": "虾饺",
    "description": "Crystal shrimp dumplings",
    "imageUrl": "data:image/webp;base64,UklGRi46AABXRUJQVlA4ICI6AABQSgGdASqQAZABPm0wlUikIqGkJBA7KIANiWdtftE8Rf/5/fNgye5oA7ga4EHcqbZH1rmq5AzK37KxAMI/qi3IP9d6IzTzOiv9KrH+fd3nD+Z9gf6P2LWFf7DwO/tPbY7Z/oHqNe1vN6jvdnYiPUonzfitG9nH0DPKb/8fQR+z/+fgrFNMJF4Hvhl2Fko1Kuay8F5iozaiYKKwBb/VlbEDhYc8caNDuy0xp8qbL9AjxSYGLSlocrvQPD+pNn+sRJhH56EbSqmwmWtOktav9kx+h/5yT9o6U3WiXapXPT+lUSIbvBGU3dM/UYuSHfL1LcSVNjfvRldJXHwiWXHTv3HqnvU/6YzhnmVXJI88nS4Gi2YMcVVI4gzTvvLv4MV4EyjjI5Fx64RPdOnPlsb8Buc/q0fIZwB5Wm6xvEa4YsZVpziFJuzPrhfFvOI8+Zg5bDychPEhWeOyxbdBLzo9GegGXEHfW1Tq5fOAhzEozRf/Z8Qj2iGLISzJF1Fhuuhk+O+f1Ar2JHnTtqBYJJohdV4/lUqKk4DScR8zV5SbTzaroff8/+nA9AcW1DpbjgeW8AOG1ugqeC16hbz3mlU6OO5tvGYvJcSAWv8eRuzPhQMFwM/BTMp4kZ35DAmMKCPdSPUaj0QvBkuAQiyzYvoA//9kp13/2cRZ6ea75/H3N9FG/6yFeOe3aZ7VsUeHeaQbzXtu+RRIHRBHtKfYWK3yXvOXyDtT58CikboHV0SiKPmiyPn7+BdYhUGQGQyqic2ojd5aq2WbKai/eDT5yEJNOPhe8ku9n+fprVEgNcqp5keEAuCj5Kd/L9KB0szSfk3mnIKzSxDWPsWdoX/EdX7YAqEvbTTf3EsoFxgQRWXl0cchE5LW1knmyzy/MT/ZSOa/+rS62fzE/mPYbfcAbLl+jQm5m/t7ZAwHh4u8RG+/T4bBkDPx/RplpXmPW2+D5WLqRJfmQRwCuSi6kMHRHDRjtrbeAYMerIZF/GxoSA1uSBthr8H3XUqcAscfvKMqjBSXN/oCBa75HWaeGYgIlLqgDQqMpZmDs4g3EO7ZNIjIJTK40fvbSGdEfq2WhQV7IwpbKGPagf74ETpQX/6XL49PZIqcqbQeVbSGbu+0pjVR3FagniDNCyj0PdnbTzt4ZrxQACYApYXVagMjONzJnrjyuw/gX0D9oTVpWXpV8GioeEF9JAVb5ES7QaIvnUO38Hw/+VXbMyPyL0aiOQ3/X8jiSRouA6DauiBkPWmAvKGZFQwn149Z8AmZZDMTUY7CwzyrAufCpwIHmptBSp1An1ev4F/pQW+iTk1aKjCXJOu4VNQNZDpLyT5TTh/9hcNlc/TLyYCb9U4kSOdEXm7uLgW/zTySCQJGYl9CaBMA+cadVxWMs+Fm/7C31CK6IEMLud03fjF/y1U9rZAo9Uw1BQuGtCmLknS2hSyL5ZO5qUYVSwFlcW+24DvnP4HMHgvcwKgJ7CtlcQMSUXiP5MXlFLxQkB8Uf+ymao+96QoqWwxS8a13W/ga4QYyBUCWSo6ljgHyHQUkSZmOLLEJwjN8R16K7jj484Ihv43Txev2Er4SCPBBqc7SGurO0FwUMVo2v135PA7J9Ncm7Gn/abWaRs3LYepB4aQj0iUlWLgR7hnL5Y0M85yyQHsiPWm7i7x7Ws94SxnP4pICKBj8kq0qK2BetxUprpuAEzQc5xWfHQttTjkyoCywffuqwNNM2CBDFP4zUnGAdx7fRciquGF/SXm/Qe9GcPLeU32XmiRBUs4vfjX4Tqeym+VTaVptIW044xIdb9z79tR7K2yWsOkNxOicDV9nmhktjkglA8XdnTtVotlqOSIoG/S697Vm42YjPyXmjhdjqwYUFJr6/DHfFlChVtICNysbBwgpBMvnLfe8SmSxQ9BPNfLgOTJEr2hbQuIKAlFHOvQWH05995wzehFlhDll/x4H6b+/C/7wfx42/7gpaQLQ7Jhq9mZhck2abiHG82+hO9YZMqC7WX1H6pWnNczFgvM0DUNMoQojFxs1VMgizso20FX6hHgisjyTzuSxHGycEOMScbvDi1AYGP+p/dd+ILR3LExdStQiCdpqfPyVlNdHjTQfdL8t6G4RN0v68+gATboOpLoR8Vh1+QodqWE4Kx4GyG6G6vkbRkqWniDecW/zP6laiINaEDeNdL2FbiRM78oaw2rvTyNrA59qkb3DrQXuCbuFtfmo4WAexVCnAfpCuknK7L3xklH8l7KpqFlj5H4luhRzz7yfSfJitIkT4qc0g2f0VXPura9pFt7dlZd1RfQPF/KgEsnSapddskV730w/CVWhM6vn8sXbB8C+WcUdIXL5pxahM7dxE+Y5RTN16cfBBIm9f8L30aA++4OtxTNit8CkpFn2Z+ahJ4eERVfAoX8nLyjiib/U2w+xJeTckpBiCelX6ltK9o3yb5hDw1sms9krgzbQ4xOu41uLHwKG6rHqTQWRlGghOITAkfJxAxy59ls7EGBbI/+8JbUTUiP5ny9pe7V49rBfGa0rt5ZRvTqgU5f5ejfu30RMKBP71oh4HB5N3AzKpcnq8PlGYWJzjk92xsQF3zS0n1EEIRqcJDrGmhRB171W2AsJqYKi70micOOGMz66Dah1vOQ2dqWIx1z5E9byhRczNK0TTRNucVoH9xM20H6pA3P7if+DRdGQCaA4nSXakeT6XS7eEKAFP+cY87hGeTg12fKnLecjmwpwXJbirpadXF4A2qqLVlSZcPOEh9JJPDnWePuwTechjzb/CHjZfWzeOtDR6QJ3651nDeN8+dGIwfShSEpChTT8fGinvbbUeBxrXf+p/JzLLXxSmByuJKU2tnvgTbsAjESfmCPcUY0HWCivffh6YW+NsDerDaFFMY+aPYB2Y+WP4O2Yh2rlkAtKy4zL0PEMv9rozH8YVWmOVwohwnN55V3/sGSyZJOgtSU21uKRL15rmm9s6YO1w4vSaku21ems3H1ecsPmbPlh9IDxWHJ4xtas9qU8laR0uS99nnvlVDQsMSNLXQakP6gvnD+l8mVuX2Q/R5JHdU8YP0m1ajSFgxUsrTq5NBcFl+ri1cJF2H//vyuipEhZiohXROT3EV5dUQitG6QrGbLx+RyKWapVWP2VoSJ5sMQEmB5KUxWcme0p+YYL/B9rQZ4OL+Qus1LHGqzJtjy4OkXvelLAI7+ZkoKDn8lyHAFlE7jihFCdH7qt4MKzcKqMLdaGq2/8yu2FESxYBFWFWZKsEFM5BE4n7ukVJ2FxJSEOvdHbqNHH9fr/Y7vzDe3Qg9UXFONIb4AujcEf9BEO0z7E1kMH7t/613Cn0rkPLfoQThJs6MsONRLuqQNhhQ0duU7Sk4G585eeT/T31a1TOnaqISoPqWTVtZWT+2IoF58EgZ0ojiIF+tAxYfc/3lHFxMfXNy7SK40zirhwCyBIAZ4exZO50ZyD/ARxydiaSls8eUYRecXe/NO8Dxh97E6YNUU76HQ2CBK+JcqCW3z4SvuZ28m09lYz2QwqwYSw0kUGUdi4qYGuz3Mb0urEra5c0AD+6x9fuQxx2/r7wFyfAv4u6LbC/krjhJY4T1ZntY0uJ+TbE0J+r4HwXg1GOkxzPNB/m1oRq1nv6y1SlIQdDjjqz0bhsahMOFlNoKxkAcPY8vIhL1mAcs4Vdd9zggZ4Hk9uuH5CvTI3QQ3J4FZKuijGICoBhS4NTm881FQw8ZxqtwriIDD/VVe4Fs757Iz2vKZ7/AkoqznjZ/MnIDSYZ8QypF8CgPyz3m+Hfv2yKebm/RQCOtTAcFddBgopJN370d5hxOqb2PyAVIcGKbTF3DuBwj8vme2ZuDpjWMKN7k+Y1qNpQvfEebzjKU6xXevlYRx7pMN8aRKCuxkn/yZFeAegDXAnU7mkA6umnB7GF2BycTLMwkuMi76zlA/oLiaUwe62ZEQ89LdDd8OezEUXugVdGujAUBDzGtHbsTtPse75UUBw7KOpFPMpk8Psx627nE2LmwpAQktmfy7pRoAtBmCcZ0RdADQguvZJpjJ1LAPhZGxhBKYMVKlCAFj7ANAfFABYkLmIs9ALd5udhnjoyNWjji0wvpASCwNlHRh9w5g2VAJmTtr8rH9hmHE3FJTqzlHcfX+saY5hDWuDOAb1LqAYtwbTVBWICOEJK5D/EIAA9UADcDDer7xFj4TXERAJ3xEYHE4/S2LgY96Iac1mp4g5A14/qidLQAhxUJBRc+3kKOQtRYEscLYNmtuSHMHGLL6qRktZZIBr2EvOq+1yIRcsWhBKAA/HAosyi0AFkpzHxXd7xzk1hqnFAWnHJ9U8PsxnDmr8nhc3churmvc7dpZ6blpAUlOi8L20CGDUbR96pSZd9FMSOSlYiUotkUANn/6MhCc5gWC5xy18dk+SdEvrGOBrln57glDBX8d0NEkXmZFz0u/wB436h/6nFln1Ir3/QV6bq74TFyiRklovnyeouLwaOsBfAQjKLW0+zrOpe9KUXJYeEKohMlmTV/q/FVwS9jmWcs3b8uUt3wW88UfW6LjZlsIcofLQ5zntC1uc1cQxCKNt7s3xPIY9f+t2OW2tzBpQSXnVzNLCQLAG3scOT1gfbbQwLTdCmxFTTd0Apet3T4i/bL/s8Vsj8Q6vbenhVy5U7FVIOXSjNtm2N0YQrIDeS+Y7tGjiErEtA4vlXK7UGaHYE4InFngZkZp6wffCGsUNJHCa6euRfuUwqtDB6XeMPCj4OKO8hPin5IY7U4xxmzDSvDN/RuS8Ad04X/l3yKlQn0Bau6QjSkexAfkzvdb+chMjq/4GAIo/gWWF99c2Oz9h6ib5U0bMQF7KBdZ7IV3sfrjZPG79UUPHVK3/wJErtBVKv9MIPASA9FjaaJz6SFXv5fW1cLlEOy6bD7EEZmE8AyibyCvXW/oPFhhQC5ZDWgzyTsT2gVhH31GX1tZO9n09w2caRGy4XqJmW5qRUbajKIwgDTULfXv8pb7OdNokcaZ7l3uGu9748D9gKA3SjTvLau+mL5zzeLN7OpG9RarHvNB6oykT5SqJQeTECUez9aKg3i3Uuc07jJfAxwuLv2W5LpfNvT51qiWiN9YF2fRGOgRSjLsrvCEQWWzq01ZqpB+4/+Eh0kHJ1rPXiKtUU4JoKFcl9mCUA8/V48Ev9VPxSCHKZraqlMy5dIeIZauQoY12nvSoqnC+jTjeuOtmEC4C0fkw2ZjiYTjNZdQYNgfue4n4N8G6np3SDz6VMgaPrF01woTmBoaMocDQVSk7NiaC900opgsNemA0aC73q8Cp3zxGatE7IeChhuGTlFqaHqcCz4cDgSnxMcFadVEoDtKShJj4r+axGAsoQL/13I6zUmQLs4138uTK2dwMpUh9sWzuCQYgZD0yz3d+p/xUaPO3mgtAQtVQBQtT5WauzQ3mQbxkz4lTOGpuH5u1B8Rtd83AqUO8mIEjEuoWEgQw6FY53IdoOPtnyOevk5PYRlzgFdpdnubIE5yngSiY1BD+xbwSBP9pBF4viOoiR73Hq4gb8ZJa2GT5Lli1SI8zGmwW7DqNRvDccTOzMAYIUuBKzxAx5pbZFc7Y8fKgR3TdIkn6k6FRSHomSTfwCrZqNPhbhM2dzkTi0rpdko41HL6ytizVfzIH3H3/TWcRK+JvvnzLfRzOUC7RuwI8cXmj94J9/6A2Zu/Jl7g1EeoQKM/YpE/Vdur8jesu1yBYbLvoal4c8AKdNFOUWNKT5xW2Ayb509/o0mHwKM/5v0bbhCyJCK3pki0YNC/KC05qtzlURfqTcHhQ0WDWw+dnfbkbQFOt7AAALkWGRcCoGvbzwcUONVz/yiBe+xPJvG54xF9yX7Zukfat+3RuaYOrAQ9+TJ7dMIqs59dKeeAv5lKGfeX0eMDDeyUJKu5XMrJ6IxkwDBHM6q77h2vdx0X91yZcjuDeI5SQCU4LelsdyyRaIry9j5CirVYeP67bemVvanM4puq+5fqPlOQUKH/2hqlenWoYtK+sbh0ecxfj5gM3CP7A7U9e5dD9Tf3xTBzWk+4HRuD+ivY7EgQI2THu0w93CRHqIof3rh4pTeuVq6TTT6dUB65kHbI9wJ1LAdntoH1O4MJjsFUwuBqVuq7dywgj1lKYCxU0gjDwtZGkN/Js+xWG99RA9lZfVj/a0OdZJJvZoi1wXJh3rgztRnANLShxJ6IpLWpqR5CyA0WRsJA9d2h8UFKnQQm7GGgV2g6VGIsiTeUCjGT88evVskpljeAW35XLsEtYL0iiYvS0F55t+/hlBi5yMFhxCslGM2RI/3UQBysDlnBXVR+swD4MBvSt7Ghy9kg+SVf4ViiWPn05sI9OueE/DzJd4BgGD7GCyC3Qgi6TtCEakpWP+K04L4hdybeOPgbJpT40X+yqPuzG6gpdSYy4bMbqdyL3+WNoYG/k2KcLkteaFGEdSQGQQvhf+BZEtTBXuZQhIK34SkJzZi4KMHB3uDj4aP9KFg888o+7/zc/LIvFnOlqMufHjZ98X/TFDaMzeu9EFGjLz8b+XZdY7tWzhcCThvILV1R4ZeiX6S8vBTcmB7iIrzMcjjS7fyyLlYhE4rXbjLgKaSfK1PGPM6N/nX6h7yQmF2JeAAlvc/FtbXfQ9ezFqX+T0VPjZzA85NwYrp9lqXCuuNr7CEmOLSdI1hTEQ3rnp9PO1RQ5rWtvYIUyNQfjNdEPl3t40AIn8Y8gkwwQ2PxYcVioY83aHlehVDef7mS6J/R9iuh77Po6ha1BuPTwS1Ui7AIn0bJerSiQj7lFAiDz/9odi6p6ljrDt+jBl/AbIC7ha6ySnVV2eBSoynqPk1L46RFj4GB5juhnpmskcSKke6bZ5kLU/4i/vNDxxTaG/aRajQLeI1CAEeA1jSozDbVrBXdo15/g1nAEqZv2RnFK5g4x8D3mIjDP3u6etBbvjUSkceDl0XSWmCPG/kmK4HT5/y7So/DSrCv2Rkq+lmzUxdT/rd6fq4amIOBEgKwjpdONxVrchduVT6ZtfoRroHLElEyrzJrq1q6kw7Ei3P7JZNZYOaUWlX0HjY/wfVKK3XKf5Mu19CHHPN20TA8HUJRuoltZalby50DGyEDx2tWTAyF+N2fDIPsHGnrbDxKtaM0MDkhM25zynBkMU3Kwf88LsSPPoF7BwszO+TyyiElzs2YbQhkU4bEtIWFYfaYX1FMdIOyI7J16bCU7GJil8TvvMKa//jJvhdnLxZeOoFR8oRn4swIlN61Z7KsMEaXMfZeNCiceZuxx6JmlJ4FpF1v3/4ByUyMwmVTMJ5aQKhmjL6IhHpfj30E+x9Z5Tijhyy2xAUrVJctTvGqFGW2U/YMhetRauW+1ZVi1hk32iZIADYBlH+r/Xkc0z1FDI7sdJNByc0F1fmD6MJC74HhaTAims2NswNQ79bvm58bAjM5LGxgySlXTs9/2Cm7LF0DiJfXF7ll0Bv//EsSmiQtD4tJSFUbLP9F+C/kOIiEfPxaUgKbdfOTZdtQyoiSMdDidS7PoYTrJB0IysJhV+Pw+5LL97/yn7BnUVsjr71K3MFvYlalnxeG+YY2YIEQbyWJ0jnS+EyFgP7m2iwbaT4d0VAutc/s2DYVBPzMZK4/JK/oI5NRBWc9N0KC0x61i5qT1e9KHRZb3DlVzQXQYqViVlNCUoW2xJRK923ndFJy9R+XU8IgLhmYNBjf5N/8x1BeK7Uf1NWyQluCW/3ZBbMY/XruGTjundRun4V6wb4BEA3qRKYiHKW7bEn+pRpROE9FhhQYHQN/tMLgv5OT2OoT7swZ4zVJLVMyZXfcmoP8mWOsJPpnb/U8egoOqeirqExpeBJu0HQJ/vger8LonaToppepH/4BvWFq8Wa1MPX++KCd+puNCt/jFP4nF8GaL5tKOfrxvwUmziw+1WenFcPAjKHdGimrCeIdP0eQ985bJNE3cuRUSUmGh0pqEhZF0X9FWCJbxsjqVh6E6xlEMSnjYXUZ8hHmIoSh6GYnBSeIVfRXr1ci/G+13X0QsLEQ09/rY7AN8gop6on4MzzYXTf+neeuJZhSzSX9yMj0kYDzlh6wuPkPaNSkJdxSemLpelXoUPG0bWYm18rHZ9SH1vrHRaQqjmg3ybKhm/o67mKGEuMyj/9d2/Oz78N/yjvtldxU7v/zgs0pwi3g9w1h//q4BNvOSHhvzcYMEnfP6BJEFFLMODwhsH3WJqz+1iueO0QEyYug8E5u6/0qm9jXJ54wHGJt+8m5zd//SihhcdRl4gFnXj1Fg4AjAUKC7LztqKQlVW3hwrPUiiqvBaG+ST5iKzWzEo5OziRMrWPKMeUMcLhXgC9g6yzzlc6jZ9obIM8BRM35uQKlDZwh5llPbvtJNCfNlfLZ8uT92yrO7/MYfOUjyRL9Tpg4zHAG284g6L5/y0J5ayM070pADaX6/h5GwDC1luAJ+WUFbGltdy3/N1pZjNQZBcd5ZbM/ifsMKBy97U9EkaMj9rVWFKLHLnywIGyEL9iy9TQr9yOfLz14iyK8Jd2nir2meZm8mJn1DTj6LL+QfZa/4U1YgN9rSqrpdP1VVeEptpiGQVat27if3MTsddhGvtborrTa2HsMY2fch/olrO+uYvb9gCWY2udsZrYjcanE7BYlsJBrZYDrA2MYH5fcMJsBiO7UnJ9Z2uC7j9G1x1ObtYOhwB8TvAz+Ea8l+laiAoF0iSIk6Nm0mMj1tOIeG6IgYrrqz6MSudyY/8UE+orboPQbhJkYIGEFVKBC6fwvgWQwv1ixPmKbgNUo+ySxkmAHS+Tk7lCP/gY5u24tUHk/Sv/Ttp8KrDjANSj8IfdXkH7Hc8VccgqCy/0hT2LzPgki1WZVKDYKNXMHac53SyLbZjaix/477Td/boy+pk+C0z/1bOil55tfV93o7AacRG0JTy7a2W+llsiuMH8CscSLRBUdg3nuptIspkYmnMHofT5lO5dSAYEFHFi4jZLgKHEp7uzGCnQzBBZ/oEv+nVJT7HFWClAK6Wx13Hyfv5+XyaIjUjrYhPDP25ooMn/ok9bfYe0S//MtYw8L3hXx3J1PDlzNXFr92RC48XE1AjtyRzlKkaFl/4Uo2jPO2DhflvM2zineoOhqjimkVV4A8ZT3NPF7e2c8PzKu12o5+0qAkWjFgSpdY4Oq4fhdxW5Jp91yeuNzWxHLu4VDXlG1Rq5he2r6umTMsSE00jQjWE/xqWtFvQhd/exU8FGzDJxW7aKeSnhX/E8AvNpHMHNoowLR4bz9Tzusu2d0m1tKa8CoSEqjekRDIA1fFLvlbFtd3xAHPVQhC51pKwQ0kDs2EymGEjBjppdDQd+9CBma2kXi6uHhi6Yvh0e2aQkq/+0vSbZZmM1+1UFuAmBSoOSrq9Lo2wfQbOEkDGcFEPM/d3Bq3EDQk6kX2DkHua1BYp3qzaXt+lSupeMh+INsGm0MeRejNjVFlsNC8phJ7i7FczKxJxHG3ubdMVhSzPJSYfSawyFzng/7vLdOhVLGJ7M2fBKiRwxJ6dPFcoqxdxbcgErquGUkV4pPQ9vFsQNSaDcKxoFz7oCVuhQPv0lCE2nDxv0/r4Hmz/vOYgC8Zi+AYUJudn3kHFDNC5Ny72NKa+iO5PUrNwFyE/KSzbQLKmVnP2kf7aq2mBMHpBc1KsSVjR83oEEYDmt1HYdWu7+R5ArIAKXOsZ0r1ORUxD8hKZZNGSdG74cBnvqnicwxDm2qdOazFtWmEE+fhk2uGXMK+Jds6Ue12y6weEHrExwYNQQXASqZ/UEILe8LgjwY7fYj/W6q7TwKqYjrzFTj7WX/JOxtayRYgy5lECCTW9Ue2uvPvQhe94bq50bGvUWGKXZSt3vhJtkODjkZ7YFxumayebCyTUT04BoYazAr9Kq1cgYiPe20rtgWmT/F4y1zvUjjhMggm+twQfURe26IPP4PwX4jS2EcCg2zKTB7Zm0AEO9J+9Xc5q34aIlHgYmKj2BOcHg0QqkOGyD8zrDgSDhoq1uDGOzUmGYjxPPPpIArcdagOvnZ07emhD7O9jj7EY1xtGdY/K9GY0eayp/ttIR93EZwSmBcEnXqn0uX8SCU6hY13za4cvNoFIHwzxsedcva1quyUGh78aKz9Smd9GcW50ae4OGt6YOvBzSj+2Pdh/wVK52JQfP6tyM6uNYKpY0lUZMq0utfa2EVmmG6Qz5Anno0hVi5sOfKABbW+HU8AvHGlS+dYRf/YNUNUZLF1fAFWJjvYumOE7r3AGK/aNXwEaFyL+3yVDlsU4dFjF/c8X+6Xl33Pi3e0ZF5O2gz8biqCvUXgGeO2GWgHmfcg6A2qdkUYEbHzcwbFv40ScDtIRgtWBj9qiPScEo6zleN/Lkzqru8NaW5NeUaAhx4Dl/bYYNoq4u+QOJ8Lhyy/mAoxeG6sSfQ27JUMTUpBUEvs/Ui5QrvlnmTwk/M5WiSp1tl6aze3t0PSLLMR3ZQerTL5nk7uE/0zX1LjUjGOIB1dTffUpSnARHnDzhIxaChX233MbhHQ4jZf/HLeNA9KB9kgKPOVi9rqbnPpbRGlsKLKI/mPdr79IX7k/SCRk+Zr8mvCpjYYga3nPwB9fYm/IEdPaLKFXo69hoaETuLHCcO6LoU0RHBlJGtqbsy4goaGjT5Rut58ptZswc7o3c7mWdqT4hxqe5vLebXiiaYohjpMKX33WfHk1hSpcrSj94nGpNWwdJV0iACpTvpFms/SXTyIHFFKjBwYnEi64Y5/yaMfU0//lJ0Pek7DWglav0lALIDzNCVptS37aHgKTALvpQDzQr1rIB4yTfdx+xPUptTXR9I74q9iCiBfI+ZgOzzUFo3tqcEWs68L8tBdegktB6tyO1ujUgTggBVOpgy/AlwRKGXK0SO1GbLkGxExwDpEOw+YektNfHc7GKNzuF3O2soqCMuyWiIGpYmyC9pCAYHlmj4FGKnaI1/TlF0TalBkYgIF6LDPdBJGKZYMXry4NQVtXddX7WVh6jTHpz490wp/yir/M9H19JrhKr2BS+vi1FZgF716XNQNT5Wm3jBUDsBjQV7r7eSo/2kLL8lpURdIK8hHkGZ6UffO0bDXT265PL9os1NuqI2GFLOd3GSWmnnW+/Z6WWgKr+Gvypk8ZrYUzICiB9EaTKTC04Rj/WH2+mOiqPSDTz/t8IQ4BCVu7Kckn4rQ6xVtGjrzKw9ltE9ucgHUy6Ml28An8EkbOGcxcvTPT4GJrlbvwL+1YSWoMXB9E8pU18yOdG3In7zOpr99oqWKMNnzm3iyCuD1MhtIp93zMAEQNkwx6mZ2c2xum7kTBQ51dxQ4v6Nea21QVCRv2cASX6G5eUYecJS/fbSIiruaVj+jdTUvgC+MMb4mQD+8cfkx/y633C79NfuwNOiorOne0M8kgkfysYPJDs1SNdGgtW5zR2IAPsET4UTg/c99ahZGSm4acPSb5jyoXDyQFiGU8uxsQpXjUHgnjX2F+3mV1S9g5kE5JUXW9A96mYaMRmaa36cW/VU8gyDaZAZG4V4mSp7Pf9luRPdSqXjbTAUuntjwoyDJM3IUP3WKED2DAlreAFyXxSv92OlYczeTsMGSzIN9YOTtZzPjc7vYjk9fxWalN7V77STMRaeNKHjaSo+2Ybf4Pf7m9dn17l/Rg/rRK4SmNV3PqGURugAtijyi1uDJA2zY/N4KJN5npi2fbpJ8BPenH+QxTemtJyZyQxB3DwPmQToz/FdzWQSPS01ChTh9jt12WC92TNrmcMsXyi7+prKHLOb/eRISph+AbAtxsY4cgASFVPgJimGk5l3Apls9p+e0QFoVnY3iGye6TwljAH5pRkT+X7tMbN8l6FYPzjR5caYvei1j0+LDK7SkGZ+I2NRZ806HJdRDib2hOwSSpQwvuSmLkn5XMPAzfcrgSnRQMW4wpeexNb7BPjyTMWHQwhJeiE2vzXGzjZ/xc6assN/k4cEXeryjkL9iaqEb4b0vBpKtyURdtGU5YS3GZGCi4GnOKgGddEMG4zXUT00NfNK5tVxUAWy2rs7yNxUKmGICvIPwIFDe+0JfwdI28NILg3hiEuTRZMp9dfsZs7YTXn3F2uYrPsKma1fdEUhGKKbCuM/ahFdaYxppAgjLoE4VFy9VkOGw2XXJ4tKy92Tg/e6+lOXF55xv/fwGTSbAq3Njfc2tr52v435vV5uEKSHSbVQHncRFFL5BpvT3kIookh+LhBxfhn1oEJl+aFb2kTHf/D2ndh1Ek5vfdvhMw9vgL7qZYNjnvXfnXt8TstdhfMf5r50Mx0S2UUQAz8SxBUPJ3P9LEtiUxsJ04OP9b9ht5sX+UA5nVDzMea82Tbiyp6GLfWbbdfNL0oFC5HC0JqbZrfDKebdJYAVNni025zVCBHWEeKbwJMpDY1oYsvME0EkoZ9Lscwo2EoNLogcobbQTQ3wMV4Zxhwj6LCLapPzAsUbwyfriqOGTjOn3BGRcd6wtlv+etAwXpIf3cFReoSCAMSl8s+YGPNQ9zSUIs7WchGqAop78fWJDamFtqC1eb1ACHTSKEiFVSBkvnT3ClC5NOKHp1Z7EiK6sex1pglVUrLKkFG4iTEQY2nCOTxmliBTuBwex+knSlrGb6ZIb0wgjagBM6wMuiPJ1AbXa2n0+9pHTZsfYzj08VhIYy8JTCX9Dx70Lny1Fr2fzdvFa1UIh6MJ8T1osKzSWmpwe8lggnCH5Yid/p0bOCRleTIAvQm/DSnSY31WJta6aD4gIpzMlaBGLPwA4+Zv3KJPWA8OuyCoSIEoUjVIziWBFaYco/ay4K2g4+0CErzVmK0kS+Vl1qUKYTP1A2L0pG72SKdb66HGuEVDOz7JBif7MSpVWyRMvANoASId5qPigMscsZwhtUPxVr4i5OkNeJX5a1LhtX/sI6cx8uKME9/GJ0mbzbFu0jCv/gOcHxEh54WcAbYAV8AehJJZyItADTcUZTkOgGu1YDVQDgMTXi/fcN/EdW5l7gB2TYFOd+J28+qBIod5R7O8heyRlV2vbk4M3RRSHaNEc5Mxdo5XnRtPzaO/bBSLmFxHqhyfeZTFgpz0f7outiSfPcRxlF7jKDZxVtCTptmAx8fp7rOV4mLMiWGBZGop6hQkUgcQI4z1+pkd78orptVEdeoXNnG8Gn7bmuXqL+0OIDnrnSzxfVuOAI1+exc0FXozmcCIbbrZ2RiZ6au3fY4w6MV9rRAqFIYY8iZGQ4T5dBlZSRGtsPkhKAyQYquUQoVENTaVHCuFFyvXBm2wqD+GB4e+L82U/rp36g22l+zGaZzq4q+D5vbm38P4QQnhorHP/bHpwCul9yNrN38NXlw045LcVq7u9bHCmGMQADmscpmFRoHEwCXxQz+FKrQamgcW79xl8NnlnvllLtmgyJ/lRPdVrkThX65tP986+2uWuc67l+8dRu8xcbnK1YYaHIvF9dpyzD0RdBof6Xdu9UjyqWHVsW6pyUmYocu7BGGjSdGpTPcS1H3GoUBqOWlA/PeLqbz8LhzV23znBmLqeQ0WO/9lFpb9oTCO2Nkeubl7Bwe6AuzCpvwtX74zaDahWS5ArtamlGdne+RmthJGIlUerm7K+by8mP1eMLjPis5Tj1qRTOlI49USFqNdJ5Pubk0iJfKKWZh5F7moCoC6CdR3D4rptn9fkM1dA6Sl9xXmB0AWh9h4eGp9u5xk0pJwPSbO3Z2F6W2mWBhiUCLC6BHm4flyhCnJ80DmqYoIvCqFcOpnNQzW+dDhkycARZniOhD9cQfMqlg/8IlUZwbxQSqhAGgGFDwTjaz6KCx+7y3qfB/Kl2mDcrdNMNbe0FPxBmGO08UkKY35h7Y+BvviJeAohRDG890HZNdiPQCcgVpH6EHLdo+U3QXxC0OyQpvaRHHqGzcpBDygyaOvdtghVYfPkz+SXGyeF0M0WWv4+NdcCFC0yQC2SZPqvY8Pe9z8iltPK6gvzW8d41pbb1cpZ1brpwMTmKAnRbXDIlkkTHCTw9uV3g6RTVIvTaYG8tqeMcIzEw9Ov6jIAF2V+x3qV5dzwerVlTF3VXDeAuNKmgvMI+ZnB1hVBeSwDaijivz2+1jrWf82bvRffe2qWyMjYj1Jtov2F73ue2cqTevsWAEWoKmUWPja6o+Fw1RJQZQrcTBe61pFk9YjrfVyC5jIeNwYDmaF7M73vbtPyL/lv/5eIYjw5bjoypGdTdt81TkNN9dGOR+ucqilW1VE1MQi7Xxk8mFPezG6k1zDIuQmS2dGbnGQqmsdiVSlfo0LlQnRBJk/KanBautKIqRxT6whkKSHjIB6QETUKx/pWFz+LeHQC86slwoYGIRiwctg0PrpqfmEC1eEa0xy11A/hC7Ct1AYyyGHAyW8RdoKy3PcawnS7O0Q2+4nzVTnl3A1OSmyNlzyYlHCg9vRIaZMHc0K3bKzVs7FstvIa0pKVCyY6kqojGZEtVYLyFMfTTCoNcvgjPYYl/gFqKyMf3btcglr/V2BKMsl8KWoS61Zcpkme9V5qnWzyeGA7SfSSeQHV8SAqsd+lRPs9mMIjI3v4WAKsL2/pMHj5Uhv+3ptRzEprOXAFKxLAAm4q86WCP5j9SxhzcDOw8KXrA0IWd1NhsZr+orQgvAuoJtU4NRr1GBHQz8Qo0OY4IFvHU3Z8GUXUe9OIFL9f22CGAZnuVQ4WXVxeCK77azkSrmcHX9BnVifhx2jSo9XSZEZQj9B+vMqLSV9N7a0GNQ5kM9BSHDKlKKR0IcN9JcYHKgUrE8aQYs6Xt+y/1Yrh7cUYs0ScgVlxPJN4HNejA6mC36Tug9lxDfGd72ctsPc3ZFH/gwbaUqGE5YYO8jpEPKSSyXk0pJalKLmKSbNifT44bGcN/uf16t2Z2DE+FPf39aMh8dnhwucTbMQIUyVhYMsoM1sZM8p4yKSYtNefXJ5Ai6AxiMLbClAa/ncoPeUP2c8SJmMvUoQhuWVomioSFnMPlqdY2Y1UGitMvXEmfxxesOacjtkdxGr71XLR/OG53ZGEF5Y7W6tdspjEqvz0a8DCBLZaqkhaHPbqi68x9HQD2AXMojlHfyCBX2cv1vNDI7bbIzRJQIkZM+p72NpTczQgzLgwdnJJikQb+YOklOlfkCHGlR40uhqmlqExLDw75fieJ9jVQ5DdALoqOgNHcAP0f6BPL+mWxMxcVV8XvOwlrdY2Zhqb1uoACddW6/5kkN1NmA5pUaMgAG9D+tHzKrWvAM4IZX99DORkBcHAt4BbjASWDnTms+pbUeTLDclD+4cq5OA43UdfPxurHGyo1brxq/hp5xSBPBXSWDMR2OmD+zEyyuEj+w7wRuIQ74pxnkmN2fmiQZ/QpNZFzSASVrFyp8zCF4f8qmifs2vpYrjVjxWlI7K+4H/gqPMghODDPpnhCmx3mVsB0drrIASBCnlb3Yqin8l0WMz+yDxYeA8OIPwq8lklG3yl75hgQNJAo+PODWfkqkQ9iRxPQPJMKIM9Q5PXAEn9TqoN1yxhSLCnahyJC0IBO5oBguL5V3Cx6Y5aNgDMDM8OeQEG4iseosQgAUw1MkzxZVAZLR6dW8mAkeMTYsxdQMOTSC4ojY3KSCeLyYC0b5RTy1H37X38B2gD7pkVWkAF6irzJGcQT/VOFfaWXj6ezfoNqWaYG0yokYd9IdJaxD8NsKXDkce1tKjJB2q0scNf9Mm9D7X5kH6hQm1QcPt/roQEF2mIhTtWsYcyjDgll82I4M2wxPOaemmCpROBn640Rl5tolgg3En/i+yGtX+RYId0x1F/HojDVyhrBP58iWSGt1814vcqRz+9oY9LuthTrRC0qJnkFhznbYsm4qcbOXgoEI22nbbjT+1NjFVzGA9QVOdAYBQMM7717Mk3R/hCAzvCTRvAAn/NLClsc/6lYrYAqoLciFj/PvsbH+fS9PhJX/BwPDQxFE31F5oR/+QfO3Zesw3SyowFepRU81cCpGJOtSwmJ+IOclpljB/w3cZLfhukyKmi+4xN5ivwBrKXE53kadH6bzPuKHT1OQ5M8mMOaBnUuDnmqaMx6gITipXrETQXfWqRqVAK3uCGqk95//yxwaI12rcnQagjGqEIRRgARTOOGTZTQw/DjmPecXx+e8XJaqeRT9Sel4GSA8giVOdtVUVfMhflU7Mmwd/0+YM58Mt17yaSzFRdk4tMB7KRHTbqdodpOQvA40OrJ4FthD7kVwuUDFogTtuXKO3XLuQpSIRcjGgP9S5SPGk/zIAGz2gX87F6MZ+T9hwTq4flr1mSSZY/0i9Hk1s4ucDQVpaKSy/PW9s0jeQyOHnHR9Bs3wGoDcBvfj7G9UXzoAr3/Yg3hgotJBbdHSYV9lGUI4eTrw9UP4q8IMeq8R6NdtmOuRKDUiWu03AYqOWUsoJbKl9n6eG/TtLlErB4cug6+QtmQzp4hHRFKhHnAbcMIMGNVp+5kTXRnhb0PbDOKtnK34uyph8IOnyMuDXdQf2RU1M0WKLF4125OpQpTQJB+vkJNta2o9JdcULeLmLlWjwPNg9LVk1ryMLLdx5sfyxYg7hEnWu6u2C9NNR0m7zhdm5kWFBosVQLcc4OH5165+q2V7FygzOyISTV46BRWtU7CTBwED8Y5RNXOeckarUQAdawnNnGZOPPKPVCnTwwkfaSrdxpYLTp9KuS5HIkqAPmRtQjK00f3rzkrAFu+DmuqLVqZXJZy92YFntcBgKIKx1lYx8PCpN6/bcQURXvLLTCoXSFgejmm7inwVRFSlMr1Ifsint+xxvDAKl24hFP2bskIltKBFluw37Mg8gDQGQgFD8sskTYrdx+n/jzGCWqhRVv6bjx6fXWxOYqJTPiinFiO9iqBtMpBqod69FWbb6c9s9R5CqahBmIIfDgUIBHl2zwfGDTvw0XbfnOdlukILVQqYvfho2xXRQbkIi8MEy8uw1l2KcQtKZwlUyXmXy0gQNziumr0kCHy/F/NEFcxMwx8SeRB0usa2ipXTBypWInYeD1o+NQPHrTTlwk/WVulA5hMjR5sr50gNmT4Tv87qbcN+8jS8KZeVgORKgphuO+yc6mxPrcj6dOw/zXWyQr6mUafwQjokGIT5KbSmnCK5v4a1z6kZ/KJTzMfvHrDX31zbk9OYBxmCkI8lfasuTIofG6KqxqPLzc7nhkdk6kslj6bN7lKzLv0mOf+ou6PEZXMvswEnqCSQDoAboL1v1OBS/DZeaJI1YiBvoGKsSSreoKQAmbN1YPykbjNyS7TO9je6EmVwa3gZDORTYCh+qxf4HOQBTT8OjwuKJd+iIxziXy/SgygiM6Z/42AVGcLmj3jE1qjSZ258O0Ms7jJLKr6Rms4+/AZo1m/V9vOeI/9xsKkWnFk1b4Bsj6Vl4BWJUi+clLGw0E93J4Qp+5Y9vzOUPz5gP5fdAY1QsL3D19YgWugl+AKYZAHL/uLHkIVn0zWEprEO+F5u/PTFk4rhQak/fDEblp6ZtOtDLEZ2CAxxrFFt0a3M2D5XxNrSRvk7aXJXQwgn+OOqLwwHy3cIAzSluKnUdZTkOvzNMjxgbLIWtJbYX3mFePLcF372y2gW22vprtLV+GNPWhA+5W7JaASISROnLHuXjuuSAStUE2Hj+Urtr5cvgn8EqBFPDD85s92ZBjPey0OiUIQemDlT2bSXxxusbZC3Q7WuFIaE/FDYCr9R+SnXMzY0mUmHBRGIMx6Fo/CPNXIKZR+n05gmm4cThCVFLX48GUiHGp7DOapOvWxGVcA5cX2+R7J8jyyndwn6LzmoXKTEB5cOWyFOVhNfk/71CkKxe98ZxlI4708nLc/yr8QHvohXlcKvnS8Z15PZrPnXkyCSZqrVh8nRyXMvO07jm6zZx0v/dN7Scyv2AG6v/iF7hI3leI9erfmzDHE3oDqv51RqawOWKeR5//CP0yCWcdhlZp9gDbtLo1L29ColPv0pwFUUgU4DVdnvI5lfusrxtGhxxHgEhIHSXCzdE/vB94qsal8xHMogGoJarHo6g1Ps/G3gtuDSrnPynEtg6hXOe6sNvB3MH+IWjkRV1i886Zk8XTdZb5MAt8BVKSRnOrn+MTnc3XpZLm4+2jIttUquChyTFGMyeOMjGGPbmoQxM7eTQl95aqGR7FEppHw5HgrjZzQm/hL2MliRMC9D6g2Yot6H3LWOmMhJrFK0QBmFzK0XfTR3oOY2BMxjjYusZd9xAwV1RckORnz+hoJiyKb1SZd/8IuYK0THmsyj3zd6bKmU0+gdjJFOrz6Qqh/0Zk2snp13oJ15bSfkdiacTDApZVcSo/T5BEYsGtv5pNVfhWOaKj10w/YTHC99qH8czc89E6g7qjpdlyDjkvSNHbN1ym1+cJZb7kj1BRhj0HwIcaXvagaCnODwQIInuMcRFlj4u/axkjC5ovIOUJ4Si7ua7jymcPGT6wd4RJ1b1aFBo29QLfSXcPYPGUUggMR8JntjeD1avcYmOxdpb4JF4j7Zn1ls5kHjNdWEhjK1svO08VyNcppWOtpQ+XKnv7AGloAC3MesS2WDXN/oCi4dE2e6x0LXP2+l2eb9X0NgdLprUSwi1WB1CeBaPiWUaM2SuGRnsZbF/P8HrkRtlRacdSbbX585M53sP+tPRtxX7U46XJYCxS4WkIe7w8xrnEBtYBs5UxupuNelM5mDITcJjhXfKFgPIO1G+OSzq0XZPZdQiiLE0uzhOZoz+7RpOUMU11PHkGDjr4PtDvCA1+/e9XsqgArMrC2TWZYC7bl5YmMItRiv3welygWPSh9fwKu5v45XuQEbJpkPyPlEDlB5QeAHQlaR8yoDLsgsFuiJMrXCbh/v12rHkw3c4EXo0lSCGlR9ClVW9QLFloJS/YK6J4h944GPGYC9u6IqqKLkeRORfzfXnLvKdZiclMaZU1Nc+h/mAUxw1cbK3ePeEhmqhzQyoqT21qW4++o8fmBpmxWmbaEIVWU2Gmcp73dXi31R9/lDAoug0ZYKpBX4o5CWlkt4G4dLWZGsDhD8QCtbmpuKtCMHvgPvV1bwO5omBjLjePVNkv6BStbmHBjk4vAhx8OHVZo1WA9vhN0uJ+9RG0xrAYA75NHM49p1mSXMDTdrlRw9CmikOMB8D/ZySGCs9fqz/0nE+lMZXcsRwl2h0TyI3y/6137txBbU8tS0Np5tVlaQPbexefyYJX4yzEWi9jHHZtkhazyI0ANojv87/RCZavjYdxAQMdNlT8a1jst/H9/3gBsnfrkNsC0I/m15f4dDW4+7UnFyp9aTo7+0V8ZT4rFw1ZFzZ0WHaBiWwZp40TBxltGrpun+HHi2BbCoNYEoL+SyOk/zdIOeiD0poiuOIsWmDbZE/rDckGN8eHbycPlNUSZRlBXBJ3Zi2iWyKBWXT2qXNPXKJcsgIlFkrJJVH9QrE87kq0gfn7YSpARvU+EA0sbNq24cb3ujTw9GR9Wq8LAnWFA/s+PYZYVk5xPFqCJSt5bGavMjp4iKcupDC3XevKAibvpk9DEb6JMKaSVDan898kohpHEELOe69Eok4J5D3kBOZKOcTVtUOqcJgHvLdZD0NYI8vtnOM2dkxy6cz2hcA3QiMeTjYZNdEho3l6O5k5EiTluY1EvDJvZnb2WaM9abRArW5pPn4nIallM24YiLTm8zvzZtrEaN3oEn1MfAFgy0giGLj3V2+7aDDhntcnwmIuAKk942CAa6LOJSyiop/js9RGWIl5Yy+Z1wYeG1uMuXuxplJNQwPHnYA4hUoEY6KmKSIl/iOYt/xslMdTGJnXtqHfGpvts/B5N27NVbNIjJ3P4yKEsgojpdqv8VJkrzgYQEq3cx9skLc+Oi3AUqcytJlGuk6kviY4IA8r0GaU3D00YUtORurQqmuE+tUWOI12R8toXd/D3sKGscR7VPUDnwI98lV+ffDWhX4jpb5Xj/K6CAEBlXrs0rKTd7QAAA==",
    "allergenNumbers": [
      1,
      2,
      6,
      11
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Golden Milk Bun",
    "price": 8900,
    "sortOrder": 5,
    "isAvailable": true,
    "nameLocal": "Golden Milk Bun",
    "nameChinese": "玉兔奶黄包",
    "description": "Sweet steamed bun with custard filling",
    "imageUrl": "/images/menu/0697_MQ.webp",
    "allergenNumbers": [
      1,
      3,
      7
    ]
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh noodles with fried tofu puffs",
    "price": 25900,
    "sortOrder": 1,
    "isAvailable": false,
    "nameLocal": "Čerstvé nudle smažené tofu pufy houby ",
    "nameChinese": "豆腐素面",
    "imageUrl": "/images/menu/0704_MQ.webp"
  },
  {
    "categoryName": "rice",
    "name": "Taiwanese Rice",
    "price": 26900,
    "sortOrder": 1,
    "isAvailable": true,
    "description": "Beef, onions"
  },
  {
    "categoryName": "drinks",
    "name": "Coffee",
    "price": 6500,
    "sortOrder": 4,
    "isAvailable": true,
    "nameLocal": "Káva",
    "imageUrl": "/images/drinks/coffee.webp"
  },
  {
    "categoryName": "noodle-soups",
    "name": "Fresh Noodles with Minced Pork & Seasonal Vegetables",
    "price": 28900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Tradiční čínské nudle s mletým vepřovým a zeleninkou 🐖",
    "nameChinese": "猪肉面",
    "description": "Fresh noodles topped with minced pork and seasonal vegetables",
    "imageUrl": "/images/menu/0642_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "steamed-dumplings",
    "name": "Steamed Pork & Chinese Cabbage Dumplings",
    "price": 17900,
    "sortOrder": 2,
    "isAvailable": true,
    "nameLocal": "Vepřové knedlíčky s čínským zelím 🐖",
    "nameChinese": "猪肉蒸饺",
    "description": "Steamed pork dumplings with napa cabbage",
    "imageUrl": "/images/menu/0560_MQ.webp",
    "allergenNumbers": [
      1,
      6
    ]
  },
  {
    "categoryName": "extras",
    "name": "Extra Noodles",
    "price": 4900,
    "sortOrder": 3,
    "isAvailable": true,
    "nameLocal": "+ Nudle"
  },
  {
    "categoryName": "baos-buns",
    "name": "Red Bean",
    "price": 8900,
    "sortOrder": 2,
    "isAvailable": true,
    "description": "Red bean",
    "imageUrl": "/images/menu/0795_MQ.webp"
  },
  {
    "categoryName": "specials",
    "name": "Orange Chicken",
    "nameLocal": "Pomerančové kuře",
    "nameChinese": "陈皮鸡",
    "description": "Crispy chicken in a bright sweet-tangy orange glaze",
    "price": 18900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "specials",
    "name": "Rou Jia Mo (Chinese Hamburger)",
    "nameLocal": "Rou Jia Mo (čínský hamburger)",
    "nameChinese": "肉夹馍",
    "description": "Slow-braised pork stuffed in a toasted flatbread bun",
    "price": 11900,
    "sortOrder": 2,
    "isAvailable": true
  },
  {
    "categoryName": "desserts",
    "name": "Mango Sticky Rice",
    "nameLocal": "Mango s lepkavou rýží",
    "nameChinese": "芒果糯米饭",
    "description": "Warm coconut sticky rice with fresh mango",
    "price": 12900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Noodle Box",
    "nameLocal": "Pracovní oběd — nudle",
    "description": "Choice of noodles + a drink. Ready fast, fewest taps.",
    "price": 15900,
    "sortOrder": 1,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Dumpling Box",
    "nameLocal": "Pracovní oběd — knedlíčky",
    "description": "6 dumplings + a drink. Office-friendly portion.",
    "price": 16900,
    "sortOrder": 2,
    "isAvailable": true
  },
  {
    "categoryName": "work-lunch",
    "name": "Work Lunch — Bao Combo",
    "nameLocal": "Pracovní oběd — bao",
    "description": "2 bao + a drink. Light and quick.",
    "price": 14900,
    "sortOrder": 3,
    "isAvailable": true
  }
];

export const settings: RealSetting[] = [
  {
    "key": "customer-info",
    "value": {
      "sections": [
        {
          "description": "Kids/family portions available on request",
          "descriptionLocal": "Dětské / rodinné porce na vyžádání",
          "title": "Kids & Family",
          "titleLocal": "Děti a rodina"
        },
        {
          "description": "10% off with valid ISIC card",
          "descriptionLocal": "10% sleva s platnou ISIC kartou",
          "title": "Students -10%",
          "titleLocal": "Studenti -10%"
        },
        {
          "description": "10% off for guests aged 65+",
          "descriptionLocal": "10% sleva pro hosty 65+",
          "title": "Seniors -10%",
          "titleLocal": "Senioři -10%"
        }
      ]
    }
  },
  {
    "key": "menu-schedule",
    "value": {
      "endDate": "2026-06-21",
      "monthLabel": "June",
      "startDate": "2026-06-15",
      "weekNumber": 3,
      "year": 2026
    }
  },
  {
    "key": "theme",
    "value": {
      "colors": {
        "accent": "#E83636",
        "available": "#2d5016",
        "background": "#FFFFFF",
        "border": "#E8E8E4",
        "price": "#28A745",
        "surface": "#FFFFFF",
        "text": "#2C2C2C",
        "textMuted": "#6B6B6B",
        "unavailable": "#dc2626"
      },
      "currency": {
        "baseCurrency": "CZK",
        "compactMode": true,
        "displayCurrencies": [
          "CZK",
          "EUR"
        ],
        "displayMode": "single",
        "rates": {
          "CNY": 0.32361,
          "CZK": 1,
          "EUR": 0.04137,
          "USD": 0.04785
        },
        "showSymbols": true
      },
      "display": {
        "imageSize": "large",
        "priceAlignment": "right",
        "showCurrencySymbol": true,
        "showImages": true
      },
      "fonts": {
        "body": "Inter, sans-serif",
        "headline": "Roboto, sans-serif",
        "price": "Open Sans, sans-serif"
      },
      "spacing": {
        "categoryGap": "3rem",
        "itemGap": "2rem",
        "scale": 1.25
      },
      "tv": {
        "columnCount": 3,
        "scaleFactor": 1.5
      },
      "typography": {
        "allergenSize": "0.8125rem",
        "bodySize": "1.25rem",
        "headlineSize": "1.5rem",
        "lineSpacing": 1.6,
        "priceSize": "1.5rem",
        "subheadlineSize": "1.25rem"
      }
    }
  },
  {
    "key": "page-settings",
    "value": {
      "home": {
        "showAllergens": false
      },
      "tv-dumplings": {
        "showAllergens": false
      },
      "tv-noodles": {
        "showAllergens": false
      }
    }
  }
];
