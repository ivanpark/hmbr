const inputSchema = {
  type:'object',
  additionalProperties:false,
  properties:{
    text:{type:'string',minLength:1,maxLength:500,description:'English spelling, broad IPA or a curated pilot phrase ID (mode=pilot). Never invent IPA or HMBR text.'},
    language:{type:'string',enum:['en'],default:'en'},
    accent:{type:'string',enum:['rp','ga'],description:'Defaults to GA for pilot mode and RP otherwise.'},
    mode:{type:'string',enum:['english','ipa','pilot'],default:'english'}
  },
  required:['text']
};
const response = {description:'Structured HMBR records with source, review, availability and display runs. English may be partial; token_results preserves zero-based spelling-token order and indexes records. Missing, malformed or conversion-error tokens have record_index=null. Unresolved engine records remain available for inspection. In connected output the same positions are preserved as non-linkable gaps.',
  content:{'application/json':{schema:{type:'object'}}}};
const post = (operationId,summary,description,schema)=>({
  operationId,summary,description,
  requestBody:{required:true,content:{'application/json':{schema}}},
  responses:{'200':response,'422':{description:'Invalid or unsupported request, or no English token yielded a record. All missing returns E-LOOKUP; other lexical errors with no usable record payload return E-LEXICON-IPA. The error includes token_results for these lexical cases.'},'401':{description:'Invalid bearer token'}}
});
export const openapi = {
  openapi:'3.1.0',
  info:{title:'HMBR Internal Tool API',version:'0.2.0',description:'Deterministic HMBR Engine. Authoritative output comes only from the tool, never an LLM-generated jamo string. Broad IPA only. Rendering needs the HMBR optical client.'},
  servers:[{url:'/'}],
  components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer'}}},
  security:[{bearerAuth:[]}],
  paths:{
    '/v1/capabilities':{get:{operationId:'list_hmbr_capabilities',summary:'List supported modes and curated GA travel phrase IDs',responses:{'200':response}}},
    '/v1/convert':{post:post('convert_hmbr','Convert English or IPA to structured HMBR','Return true engine-generated HMBR structure, canonical availability, provenance and optical display runs. Do not copy plain preview as final rendering.',inputSchema)},
    '/v1/connected':{post:post('connected_hmbr','Inspect optional connected speech','Give candidate links separately from chosen links. Keep original records and phonetically narrow annotations separate.',{
      ...inputSchema,properties:{...inputSchema.properties,
        selection:{type:'array',items:{type:'string'},default:[],maxItems:100,description:'Explicit candidate IDs selected by learner. Empty by default.'},
        options:{type:'object',additionalProperties:false,properties:{
          pace:{type:'string',enum:['slow','normal','fast']},
          emphasis:{type:'array',items:{type:'integer',minimum:0}},
          pauses:{type:'array',items:{type:'integer',minimum:0}}
        }}
      }
    })},
    '/v1/render':{post:post('render_hmbr_runs','Prepare HMBR optical display runs','Produces display layout and scale metadata. It does NOT produce a raster or finished SVG image.',inputSchema)}
  }
};
