        // An inverted sunrise suspended above a receding mountain pass
        vec2 uv=p+off*.047;
        float sun=length((uv-vec2(.05,.06))*vec2(1.,.78));
        vec3 dawn=mix(vec3(1.,.31,.09),vec3(.06,.12,.28),smoothstep(.0,.8,uv.y));
        dawn+=vec3(1.,.56,.18)*(.044/(sun+.025)+3.*(1.-smoothstep(.165,.17,sun)));
        for(int i=0;i<5;i++){
          float n=float(i);
          float x=uv.x+n*3.;
          float ridge=.32*abs(uv.x)-.09-.106*n+.086*sin(9.*x)+.037*sin(31.*x)+.015*sin(81.*x);
          if(uv.y<ridge)dawn=vec3(.23,.082,.09)*exp(-n*.8);
        }
        vec3 col=mix(refl*.65,dawn, .93*(1.-smoothstep(.55,.97,r)));
