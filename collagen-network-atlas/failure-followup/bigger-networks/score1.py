import sys;from analysis import *
for t in sys.argv[1:]:
    d=load(t);r=primary(d,t);print(t,'rows',r['rows'],'graphs',r['graphs'],'| R2 %.3f -> %.3f'%(r['r2_base'],r['r2_delta']),'| rmse %.3f -> %.3f'%(r['rmse0'],r['rmse1']),'| cut %.3f [%.3f, %.3f]'%(r['cut'],r['lo'],r['hi']),'fam',r['fam_up'],'/',r['nfam'],'graphs',r['graphs_up'],'PASS',r['PASS']);print('   ',r['fam'],d.attrs)
