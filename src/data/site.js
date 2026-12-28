export const site = {
  name: "Ashraf Hamil",
  phoneDisplay: "011-6252 1464",
  phoneIntl: "601162521464",
  github: "https://github.com/ashrafhamil",
  linkedin: "https://www.linkedin.com/in/ashrafhamil",
  instagram: "https://www.instagram.com/ashrafhamil/",
};

export const waLink = (text) =>
  `https://wa.me/${site.phoneIntl}?text=${encodeURIComponent(text)}`;
