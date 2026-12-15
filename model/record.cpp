// Perfil de revolução em mm. O shader gira os segmentos ao redor de Z.
struct Ring {float r,z;};
struct Record {
 Ring rings[190]{};
 constexpr Record(){
 int n=0;
 for(auto p:front) rings[n++]=p;
 for(int i=0;i<88;i++){
 float r=58+i;
 float depth=i%22==0?.17f:.055f;
 rings[n++]={r+.45f,-depth};
 rings[n++]={r+1,0};
 }
 for(auto p:edge)rings[n++]=p;
 }
 static constexpr Ring front[]={{3.6f,-1.1f},{3.6f,0},{52,0},{53,.2f},{54,0},{58,0}};
 static constexpr Ring edge[]={{147,.25f},{149,.25f},{149.9f,0},{150,-.5f},{149.8f,-1.1f},{149,-1.5f},{4,-1.5f},{3.6f,-1.1f}};
};
#pragma section(".record",read)
extern "C" __declspec(allocate(".record")) const Record record{};
