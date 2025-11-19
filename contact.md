---
layout: default
title: Contact
---

<section class="container">
  <h2>Contact Us</h2>
  <p>Write your content here. Example:</p>

  <form id="contactForm">
    <label>আপনার নাম:<br><input name="name" type="text" /></label><br><br>
    <label>ইমেল:<br><input name="email" type="email" /></label><br><br>
    <label>বার্তা:<br><textarea name="message" rows="6"></textarea></label><br><br>
    <button type="submit">Send</button>
  </form>
</section>

<script>
  // optional: run page scripts after includes loaded (header/footer)
  document.addEventListener('includes:loaded', ()=> {
    console.log('header/footer injected — contact page ready');
    // page-specific JS (form submit handler)
    const f = document.getElementById('contactForm');
    if(f) f.addEventListener('submit', (e)=> {
      e.preventDefault();
      alert('Thanks — form handling not implemented in demo.');
    });
  });
</script>
