// Current year in the footer
document.getElementById("year").textContent = new Date().getFullYear();

// Reveal sections as they scroll into view
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.1 }
);

document.querySelectorAll(".section").forEach((el) => observer.observe(el));
