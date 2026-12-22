---
permalink: /
title: ""
excerpt: ""
author_profile: true
redirect_from:
  - /about/
  - /about.html
---

{% if site.google_scholar_stats_use_cdn %}
{% assign gsDataBaseUrl = "https://cdn.jsdelivr.net/gh/" | append: site.repository | append: "@" %}
{% else %}
{% assign gsDataBaseUrl = "https://raw.githubusercontent.com/" | append: site.repository | append: "/" %}
{% endif %}
{% assign url = gsDataBaseUrl | append: "google-scholar-stats/gs_data_shieldsio.json" %}

<section class="rosysky-top-feature" id="rosysky" aria-label="RosySky Sunrise and Sunset Glow Observatory">
  <div class="rosysky-top-feature__body">
    <div class="rosysky-top-feature__eyebrow">Featured Project · Atmospheric Optics &amp; Photography</div>
    <h2 class="rosysky-top-feature__title">
      <a href="https://rosysky.cloud.run" target="_blank" rel="noopener noreferrer">RosySky · 霞光观测台 — Sunrise &amp; Sunset Glow Forecast</a>
    </h2>
    <p class="rosysky-top-feature__desc">
      Global 3-day sunrise and sunset glow (火烧云) forecasting observatory modeling 3D solar ray paths, multi-layer cloud geometry, aerosol extinction, and live Windy cloud distribution.
    </p>
  </div>
  <div class="rosysky-top-feature__cta">
    <a class="rosysky-top-feature__btn" href="https://rosysky.cloud.run" target="_blank" rel="noopener noreferrer">Open RosySky →</a>
    <span class="rosysky-top-feature__domain">rosysky.cloud.run</span>
  </div>
</section>

<span class='anchor' id='about-me'></span>

I am Chen Zuo (左 晨), currently a doctoral course student in the [Optical Wireless Power Transmission (OWPT) Laboratory](http://vcsel-www.pi.titech.ac.jp/index-j.html) at the [Institute of Science Tokyo](https://www.isct.ac.jp/en)(previously Tokyo Institute of Technology), advised by [Prof. Tomoyuki Miyamoto](https://www.first.iir.titech.ac.jp/member/core3/#miyamoto).
I completed my undergraduate studies at [Suzhou University of Technology](https://www.szut.edu.cn/)(previously Changshu Institute of Technology) in 2021, and received my B.Eng. degree in Optoelectronic Information Science and Technology. 
I then started the Integrated Doctor Course at Electronic and Electrical Department in Institute of Science Tokyo, receied Master degress in 2023.
Since 2022 I have also been a research assistant at FIRST, Institute of Innovative Research (IIR) in Science Tokyo, where I together with lab members researching prototype IoT-enabled OWPT system and the closed-loop control&tracking towards OWPT power receiving target.
From Nov 2025 to Apr 2026, I am a postgraduate researcher at [University of Glasgow](https://www.gla.ac.uk/), UK, in the Semiconductor Photonic Materials and Devices Group, supervised by [Prof. Stephen Sweeney](https://www.gla.ac.uk/schools/engineering/staff/stephensweeney/).
Our research for OWPT is mainly construction of close-range indoor and long-range outdoor OWPT, and also system integration. It contains various fields such as VCSEL beam-shaping, automatic laser-emission regulation, uniting optical design, semiconductor physics, and computer-vision-driven control.
Take a glance at the [OWPT technology here!](https://youtu.be/pdI2E4NjI8s?si=lOi6FKB9_znatIfj)

**Research Interest** Currently, I am focusing on Camera based safety system for OWPT, a method will lead to new standard for Laser Safety, *Automatic Emission Control(AEC)*.
This includes [Beam Tracking](http://dx.doi.org/10.1109/ACCESS.2025.3542769), [Shaping](https://doi.org/10.3390/en18092310), Beam Control, Object Recognition and more. More specific topics:

- Architecture and evaluation of OWPT system in mid to long distance OWPT.
- Laser power converter performance assessment and optics design for OWPT applications.
- OWPT safety related: using sensors or cameras to fulfill AEC for safety of laser devices.
- Semiconductor Laser device fabrication and characterization.

Outside the lab, I enjoy hiking and photography—occasional snapshots and trip logs appear on my blog.

# 🔥 News

- _[2026]_: &nbsp; Accepted to **OWPT2026**: work on OWPT safety research for edge deployment.
- _[2026]_: &nbsp; Accepted to **OWPT2026**: joint research with **University of Glasgow** and **FBH Germany** on space OWPT using a 970 nm laser and InGaAs PV.
- _[2025.11]_: &nbsp; Started the Visiting Researcher in **University of Glasgow**, UK, supervised by Prof. Stephen Sweeney!
- _[2025.04]_: &nbsp;🎉🎉 Awarded with **Student Paper Award** on The 7th Optical Wireless and Fiber Power Transmission Conference!

# 📸 Photograph Blog

{% assign recent = site.posts | slice: 0, 3 %}

<section id="recent-posts">
  <h2>Recent posts</h2>
  <ul>
    {% for post in recent %}
      <li>
        <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
        <span class="date">{{ post.date | date: "%b %d, %Y" }}</span>
      </li>
    {% endfor %}
  </ul>

<a class="btn btn-sm" href="{{ '/blog/' | relative_url }}">See all&nbsp;posts →</a>

</section>

# 📝 Publications

## Journal Papers

- [Low Latency and Multi-Target Camera-Based Safety System for Optical Wireless Power Transmission](https://www.mdpi.com/2304-6732/13/2/156)  
  Chen Zuo, Tomoyuki Miyamoto  
  *MDPI Photonics*
- [Camera-Based Safety System for Optical Wireless Power Transmission Using Dynamic Safety-Distance](https://www.mdpi.com/2304-6732/11/6/500)  
  Chen Zuo, Tomoyuki Miyamoto  
  *MDPI Photonics*

## Conferences

- Vision-Kinematic Fusion Approach for Real-Time Safety of Steerable Beams in Optical Wireless Power Transmission  
  Chen Zuo, Tomoyuki Miyamoto  
  *MOC2025*
- [Advanced OWPT Safety System: Improved Metrics and Optimization for Multiple Intrusion Objects](https://pub.confit.atlas.jp/ja/event/opic2025/presentation/OWPT2-02)  
  Chen Zuo, Tomoyuki Miyamoto  
  *OWPT2025*
- 3D-Camera Based Optical Wireless Power Transmission Safety System for Light Beam Scanning Applications  
  Chen Zuo, Tomoyuki Miyamoto  
  *MOC2024*
- [Integrative Dynamic Safety System for OWPT: Real-Time Velocity and Distance-Based Safety Control](https://confit.atlas.jp/guide/event/opic2024/subject/OWPT6-02/detail)  
  Chen Zuo, Tomoyuki Miyamoto  
  *OWPT2024*
- [Improvement of Optical Wireless Power Transmission Safety System Using Depth Camera by New Safety Distance](https://confit.atlas.jp/guide/event/opic2023/subject/OWPT11-05/crosssearch)  
  Chen Zuo, Tomoyuki Miyamoto  
  *OWPT2023*

# 🎖 Honors and Awards

- _2025_ Student Paper Award — OWPT 2025
- _2023_ [Student Paper Award — OWPT 2023](https://www.first.iir.titech.ac.jp/detail_1455/)
- _2023_ [Outstanding Master Student Award — Institute of Science Tokyo 2023](https://educ.titech.ac.jp/ee/eng/news/2024_04/065884.html)
- _2021_ Excellent Undergraduate Thesis — Suzhou University of Technology 2021
- University Scholarship (Second) — 2018
- Excellent AIESEC Global Volunteer — 2018

# 📖 Educations

- **Nov 2025 – Apr 2026** | PGR, University of Glasgow | _Semiconductor Photonic Materials and Devices Group_ |
- **Oct 2023 – Sep 2026** | Ph.D.(Eng.), Institute of Science Tokyo | _Advanced OWPT Safety System toward Error-Free Safety_ |
- **Nov 2021 – Jul 2023** | M.Eng., Institute of Science Tokyo | _Fundamental Investigation of Camera-Based Safety System of OWPT_ |
- **Sep 2017 – Jun 2021** | B.Eng., Suzhou University of Technology | _Mode Characteristics Analysis of the Ridged Waveguide_ |<!-- :contentReference[oaicite:6]{index=6}:contentReference[oaicite:7]{index=7} -->

[//]: # "# 💬 Invited Talks"
[//]: # "- *2021.06*, Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus ornare aliquet ipsum, ac tempus justo dapibus sit amet. "
[//]: # "- *2021.03*, Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus ornare aliquet ipsum, ac tempus justo dapibus sit amet.  | [[video]](https://github.com/)"

# 💻 Internships

- _2022.05 - Present_, Research Assistant, FIRST, IIR, Institute of Science Tokyo, Japan.
